// Command fhe-service exposes the go-fhe blind Oracle as an HTTP service — the
// runnable form of the node-seal-bridge replacement for Go-native clients.
//
// TRUST TOPOLOGY
// --------------
// This service is the BLIND EVALUATOR: it holds the BGV parameters and an
// evaluator but NO secret key. A client encrypts a score locally, POSTs the
// serialized ciphertext here, and gets back the evaluated ciphertext; only the
// client-side authority (which holds the secret key) can decrypt. The service
// structurally cannot learn any score it processes.
//
// ENDPOINTS
// ---------
//
//	GET  /fhe/health                 -> service + parameter info (no secrets)
//	POST /fhe/evaluate?bonus=&factor= -> body: base64 ciphertext; returns base64
//	                                     evaluated ciphertext ((score+bonus)*factor)
//
// The only remaining gap to also serve BROWSERS is idea #11 (a browser-compatible
// ciphertext serialization); Go-native clients work today via the binary format.
package main

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strconv"

	gofhe "bobcoin-go-fhe"
)

// oracle is the shared blind evaluator (no secret key). Constructed once at
// startup; BGV parameter setup is expensive, so we do not repeat it per request.
var oracle = func() *gofhe.Oracle {
	o, err := gofhe.NewOracle()
	if err != nil {
		// A parameter failure is not recoverable — fail fast at startup rather
		// than serving a subtly broken oracle.
		log.Fatalf("FHE oracle init: %v", err)
	}
	return o
}()

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("/fhe/health", handleHealth)
	mux.HandleFunc("/fhe/evaluate", handleEvaluate)

	addr := ":4010" // dedicated FHE-service port (4000=node, 4001=go-lattice, 3001=game)
	log.Printf("go-fhe blind oracle listening on %s (GET /fhe/health, POST /fhe/evaluate)", addr)
	log.Fatal(http.ListenAndServe(addr, cors(mux)))
}

// handleHealth reports the oracle is up and which parameters it uses. It never
// exposes key material (the oracle has none).
func handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"service": "go-fhe-blind-oracle",
		"scheme":  "BGV (lattigo v6)",
		"mode":    "blind evaluation (no secret key held)",
		"formula": "(score + bonus) * factor",
		"status":  "ok",
	})
}

// handleEvaluate applies the blind transform to a base64 ciphertext. The request
// body is the serialized ciphertext; bonus/factor come from the query string.
// The response is the base64 serialized evaluated ciphertext.
func handleEvaluate(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST required", http.StatusMethodNotAllowed)
		return
	}

	bonus := parseUint(r, "bonus", 10)  // mirror the node-seal oracle default
	factor := parseUint(r, "factor", 2) // mirror the node-seal oracle default

	body, err := io.ReadAll(io.LimitReader(r.Body, 1<<22)) // 4 MiB cap (ciphertexts are ~1.5 MiB)
	if err != nil {
		http.Error(w, "read body: "+err.Error(), http.StatusBadRequest)
		return
	}
	ctBytes, err := base64.StdEncoding.DecodeString(string(body))
	if err != nil {
		http.Error(w, "base64: "+err.Error(), http.StatusBadRequest)
		return
	}

	ct, err := gofhe.UnmarshalCiphertext(ctBytes)
	if err != nil {
		http.Error(w, "ciphertext: "+err.Error(), http.StatusBadRequest)
		return
	}

	evaluated, err := oracle.Evaluate(ct, bonus, factor) // blind — the oracle never decrypts
	if err != nil {
		http.Error(w, "evaluate: "+err.Error(), http.StatusInternalServerError)
		return
	}
	out, err := gofhe.MarshalCiphertext(evaluated)
	if err != nil {
		http.Error(w, "marshal result: "+err.Error(), http.StatusInternalServerError)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"status":      "ok",
		"formula":     fmt.Sprintf("(score + %d) * %d", bonus, factor),
		"result":      base64.StdEncoding.EncodeToString(out),
		"resultBytes": len(out),
		"note":        "blind evaluation — service holds no secret key",
	})
}

// parseUint reads a non-negative integer query parameter with a default.
func parseUint(r *http.Request, key string, def uint64) uint64 {
	if v := r.URL.Query().Get(key); v != "" {
		if n, err := strconv.ParseUint(v, 10, 64); err == nil {
			return n
		}
	}
	return def
}

// writeJSON emits a JSON response with a permissive CORS header. The FHE service
// is designed to be called from the local game server and dev tooling; a
// production deployment behind the same origin would tighten this to an allowlist.
func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

// cors wraps a handler with a RESTRICTED origin allowlist. The FHE service is
// called from the local frontend and game server only, so we reflect just those
// origins rather than a wildcard — a wildcard would let ANY website drive this
// oracle. Add origins here if the deployment surface grows; never fall back to
// "*" for a credentialed/evaluating endpoint.
func cors(next http.Handler) http.Handler {
	allowed := map[string]bool{
		"http://localhost:5173": true,  // Vite dev frontend
		"http://127.0.0.1:5173": true,
		"http://localhost:4173": true,  // Vite preview / production frontend (DEPLOY.md)
		"http://127.0.0.1:4173": true,
		"http://localhost:4000": true, // Node engine
		"http://localhost:4001": true, // Go-Lattice
		"http://localhost:3001": true, // Go game server
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if origin := r.Header.Get("Origin"); allowed[origin] {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
		}
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
