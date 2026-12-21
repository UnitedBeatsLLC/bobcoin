package main

import (
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"
	"github.com/mr-tron/base58"
)

type Config struct {
	Port          string
	LatticeURL    string
	GameServerURL string
	UploadsDir    string
	DownloadsDir  string
	ShardsDir     string
	ManifestsDir  string
	WalletFile    string
	TorrentsFile  string
	ManifestsFile string
}

type Wallet struct {
	PublicKey  string `json:"publicKey"`
	PrivateKey string `json:"privateKey"`
}

type SporaProof struct {
	InfoHash  string `json:"infoHash"`
	Challenge int    `json:"challenge"`
	ChunkHash string `json:"chunkHash"`
}

type Block struct {
	Type          string      `json:"type"`
	Account       string      `json:"account"`
	Previous      *string     `json:"previous"`
	Balance       float64     `json:"balance"`
	StakedBalance float64     `json:"staked_balance"`
	Height        int         `json:"height"`
	Link          string      `json:"link"`
	Spora         *SporaProof `json:"spora,omitempty"`
	Payload       interface{} `json:"payload,omitempty"`
	Timestamp     int64       `json:"timestamp"`
	Hash          string      `json:"hash"`
	Signature     string      `json:"signature"`
}

type TorrentRecord struct {
	Magnet   string `json:"magnet"`
	InfoHash string `json:"infoHash"`
	Name     string `json:"name,omitempty"`
	Size     int64  `json:"size,omitempty"`
	AddedAt  int64  `json:"addedAt"`
	Source   string `json:"source,omitempty"`
	Accepted bool   `json:"accepted"`
}

type Bid struct {
	ID         string  `json:"id"`
	Magnet     string  `json:"magnet"`
	Amount     float64 `json:"amount"`
	Status     string  `json:"status"`
	AcceptedBy string  `json:"acceptedBy,omitempty"`
}

type PendingTx struct {
	Hash   string  `json:"hash"`
	Amount float64 `json:"amount"`
}

type APIResponse struct {
	Success  bool        `json:"success"`
	Error    string      `json:"error,omitempty"`
	Hash     string      `json:"hash,omitempty"`
	Bids     []Bid       `json:"bids,omitempty"`
	Pending  []PendingTx `json:"pending,omitempty"`
	Balance  float64     `json:"balance,omitempty"`
	Frontier string      `json:"frontier,omitempty"`
}

type SignalMessage struct {
	Type      string      `json:"type"`
	RoomID    string      `json:"roomID,omitempty"`
	Initiator bool        `json:"initiator,omitempty"`
	Signal    interface{} `json:"signal,omitempty"`
	PublicKey string      `json:"publicKey,omitempty"`
	Trust     float64     `json:"trust,omitempty"`
}

type MatchConnection struct {
	conn      *websocket.Conn
	opponent  *MatchConnection
	roomID    string
	publicKey string
	trust     float64
}

type ShardUploadRequest struct {
	Hash string `json:"hash"`
	Data string `json:"data"`
}

type ManifestPublishRequest struct {
	Manifest map[string]interface{} `json:"manifest"`
}

type SuperTorrentService struct {
	cfg            Config
	wallet         Wallet
	nodeID         string
	started        time.Time
	mu             sync.RWMutex
	torrents       map[string]*TorrentRecord
	manifests      map[string]map[string]interface{}
	httpClient     *http.Client
	matchMu        sync.Mutex
	waitingPlayers map[string]*MatchConnection
	upgrader       websocket.Upgrader
}

var coreArcadeAnchors = []struct {
	Name   string
	Magnet string
}{
	{Name: "bobsgame-arcade-tokyo", Magnet: "magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef12345678"},
	{Name: "fwber-hq-node", Magnet: "magnet:?xt=urn:btih:abcdef1234567890abcdef1234567890abcdef12"},
}

func main() {
	loadDotEnv()
	cfg := Config{
		Port:          envOrDefault("SUPERNODE_PORT", "8081"),
		LatticeURL:    envOrDefault("LATTICE_URL", "http://localhost:4001"),
		GameServerURL: envOrDefault("GAME_SERVER_URL", "http://localhost:3001"),
		UploadsDir:    envOrDefault("SUPERTORRENT_UPLOADS_DIR", filepath.Join("go-supertorrent", "uploads")),
		DownloadsDir:  envOrDefault("SUPERTORRENT_DOWNLOADS_DIR", filepath.Join("go-supertorrent", "downloads")),
		ShardsDir:     envOrDefault("SUPERTORRENT_SHARDS_DIR", filepath.Join("go-supertorrent", "shards")),
		ManifestsDir:  envOrDefault("SUPERTORRENT_MANIFESTS_DIR", filepath.Join("go-supertorrent", "manifests")),
		WalletFile:    envOrDefault("SUPERTORRENT_WALLET_FILE", filepath.Join("go-supertorrent", "wallet.json")),
		TorrentsFile:  envOrDefault("SUPERTORRENT_TORRENTS_FILE", filepath.Join("go-supertorrent", "torrents.json")),
		ManifestsFile: envOrDefault("SUPERTORRENT_MANIFESTS_FILE", filepath.Join("go-supertorrent", "manifests.json")),
	}

	service, err := NewSuperTorrentService(cfg)
	if err != nil {
		log.Fatalf("failed to initialize go-supertorrent: %v", err)
	}

	go service.bootstrapWalletOnLattice()
	go service.pollOpenBids()
	go service.simulateDownloadProgress()

	mux := http.NewServeMux()
	mux.HandleFunc("/", service.handleRoot)
	mux.HandleFunc("/status", service.handleStatus)
	mux.HandleFunc("/stats", service.handleStats)
	mux.HandleFunc("/bankroll", service.handleProxyBankroll)
	mux.HandleFunc("/mint", service.handleProxyMint)
	mux.HandleFunc("/burn", service.handleProxyBurn)
	mux.HandleFunc("/transactions", service.handleProxyTransactions)
	mux.HandleFunc("/fhe-oracle", service.handleProxyFHEOracle)
	mux.HandleFunc("/submit-proof", service.handleProxySubmitProof)
	mux.HandleFunc("/sdk/v1/vitality", service.handleProxyVitality)
	mux.HandleFunc("/market/bid", service.handleProxyMarketBid)
	mux.HandleFunc("/market/accept", service.handleProxyMarketAccept)
	mux.HandleFunc("/market/bids", service.handleProxyMarketBids)
	mux.HandleFunc("/oracle/audits", service.handleProxyOracleAudits)
	mux.HandleFunc("/add-torrent", service.handleAddTorrent)
	mux.HandleFunc("/remove-torrent", service.handleRemoveTorrent)
	mux.HandleFunc("/upload", service.handleUpload)
	mux.HandleFunc("/upload-shard", service.handleUploadShard)
	mux.HandleFunc("/publish-manifest", service.handlePublishManifest)
	mux.HandleFunc("/manifests", service.handleListManifests)
	mux.HandleFunc("/manifests/", service.handleGetManifest)
	mux.HandleFunc("/shards/", service.handleGetShard)
	mux.HandleFunc("/peers", service.handlePeers)
	mux.HandleFunc("/verify-attestation", service.handleVerifyAttestation)
	mux.HandleFunc("/spora/", service.handleSpora)

	log.Printf("[go-supertorrent %s] listening on :%s", service.nodeID, cfg.Port)
	if err := http.ListenAndServe(":"+cfg.Port, withCORS(mux)); err != nil {
		log.Fatalf("go-supertorrent server failed: %v", err)
	}
}

func NewSuperTorrentService(cfg Config) (*SuperTorrentService, error) {
	for _, dir := range []string{cfg.UploadsDir, cfg.DownloadsDir, cfg.ShardsDir, cfg.ManifestsDir, filepath.Dir(cfg.WalletFile), filepath.Dir(cfg.TorrentsFile)} {
		if dir == "." || dir == "" {
			continue
		}
		if err := os.MkdirAll(dir, 0o755); err != nil {
			return nil, err
		}
	}

	wallet, err := loadOrCreateWallet(cfg.WalletFile)
	if err != nil {
		return nil, err
	}

	torrents, err := loadTorrentRegistry(cfg.TorrentsFile)
	if err != nil {
		return nil, err
	}

	manifests, err := loadManifestRegistry(cfg.ManifestsFile)
	if err != nil {
		return nil, err
	}

	svc := &SuperTorrentService{
		cfg:            cfg,
		wallet:         wallet,
		nodeID:         "sn_" + shortHash(wallet.PublicKey),
		started:        time.Now(),
		torrents:       torrents,
		manifests:      manifests,
		httpClient:     &http.Client{Timeout: 15 * time.Second},
		waitingPlayers: make(map[string]*MatchConnection),
		upgrader: websocket.Upgrader{
			CheckOrigin: func(r *http.Request) bool { return true },
		},
	}

	for _, anchor := range coreArcadeAnchors {
		infoHash := magnetInfoHash(anchor.Magnet)
		if _, ok := svc.torrents[infoHash]; !ok {
			svc.torrents[infoHash] = &TorrentRecord{Magnet: anchor.Magnet, InfoHash: infoHash, Name: anchor.Name, AddedAt: time.Now().UnixMilli(), Source: "core-anchor", Accepted: true}
		}
	}
	if err := svc.saveTorrents(); err != nil {
		return nil, err
	}

	return svc, nil
}

func loadOrCreateWallet(path string) (Wallet, error) {
	if data, err := os.ReadFile(path); err == nil {
		var wallet Wallet
		if err := json.Unmarshal(data, &wallet); err != nil {
			return Wallet{}, err
		}
		return wallet, nil
	}

	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return Wallet{}, err
	}
	wallet := Wallet{PublicKey: base58.Encode(pub), PrivateKey: base58.Encode(priv)}
	data, _ := json.MarshalIndent(wallet, "", "  ")
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return Wallet{}, err
	}
	return wallet, nil
}

func loadTorrentRegistry(path string) (map[string]*TorrentRecord, error) {
	registry := make(map[string]*TorrentRecord)
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return registry, nil
		}
		return nil, err
	}
	var list []*TorrentRecord
	if err := json.Unmarshal(data, &list); err != nil {
		return nil, err
	}
	for _, item := range list {
		registry[item.InfoHash] = item
	}
	return registry, nil
}

func (s *SuperTorrentService) saveTorrents() error {
	s.mu.RLock()
	list := make([]*TorrentRecord, 0, len(s.torrents))
	for _, record := range s.torrents {
		copyRecord := *record
		list = append(list, &copyRecord)
	}
	s.mu.RUnlock()
	data, _ := json.MarshalIndent(list, "", "  ")
	return os.WriteFile(s.cfg.TorrentsFile, data, 0o644)
}

func (s *SuperTorrentService) saveManifests() error {
	s.mu.RLock()
	list := make([]map[string]interface{}, 0, len(s.manifests))
	for _, m := range s.manifests {
		list = append(list, m)
	}
	s.mu.RUnlock()
	data, _ := json.MarshalIndent(list, "", "  ")
	return os.WriteFile(s.cfg.ManifestsFile, data, 0o644)
}

func loadManifestRegistry(path string) (map[string]map[string]interface{}, error) {
	registry := make(map[string]map[string]interface{})
	data, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return registry, nil
		}
		return nil, err
	}
	var list []map[string]interface{}
	if err := json.Unmarshal(data, &list); err != nil {
		return nil, err
	}
	for _, item := range list {
		if id, ok := item["manifestId"].(string); ok {
			registry[id] = item
		}
	}
	return registry, nil
}

func (s *SuperTorrentService) bootstrapWalletOnLattice() {
	time.Sleep(5 * time.Second)
	if err := s.bootstrapWalletOnLatticeOnce(); err != nil {
		log.Printf("[go-supertorrent] bootstrap error: %v", err)
	}
}

func (s *SuperTorrentService) bootstrapWalletOnLatticeOnce() error {
	frontier, _, _, err := s.fetchFrontier(s.wallet.PublicKey)
	if err != nil {
		return err
	}
	if frontier != nil {
		return nil
	}
	log.Printf("[go-supertorrent] account not open on lattice, requesting bootstrap mint")

	payload := map[string]interface{}{"amount": 1, "reason": "Go SuperTorrent Bootstrapping", "address": s.wallet.PublicKey}
	var mintResp APIResponse
	if err := s.postJSON(s.cfg.GameServerURL+"/mint", payload, &mintResp); err != nil {
		return err
	}
	if !mintResp.Success {
		return fmt.Errorf("%s", mintResp.Error)
	}

	pending, err := s.fetchPending(s.wallet.PublicKey)
	if err != nil {
		return err
	}
	if len(pending) == 0 {
		return fmt.Errorf("no pending bootstrap funds found")
	}

	baseHash := hashString(s.wallet.PublicKey)
	challenge := parseChallenge(baseHash)
	infoHash := magnetInfoHash(coreArcadeAnchors[0].Magnet)
	chunkHash := hashString(infoHash + strconv.Itoa(challenge))
	balance := pending[0].Amount
	now := time.Now().UnixMilli()
	block := &Block{Type: "open", Account: s.wallet.PublicKey, Previous: nil, Balance: balance, StakedBalance: 0, Height: 0, Link: mintResp.Hash, Spora: &SporaProof{InfoHash: infoHash, Challenge: challenge, ChunkHash: chunkHash}, Timestamp: now}
	signBlock(block, s.wallet.PrivateKey)

	var resp APIResponse
	if err := s.postJSON(s.cfg.LatticeURL+"/process", map[string]interface{}{"block": block}, &resp); err != nil {
		return err
	}
	if !resp.Success {
		return fmt.Errorf("%s", resp.Error)
	}
	log.Printf("[go-supertorrent] lattice wallet opened successfully")
	return nil
}

func (s *SuperTorrentService) pollOpenBids() {
	ticker := time.NewTicker(10 * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		if err := s.processOpenBidsOnce(); err != nil {
			log.Printf("[go-supertorrent] open bid polling error: %v", err)
		}
	}
}

func (s *SuperTorrentService) processOpenBidsOnce() error {
	var resp APIResponse
	if err := s.getJSON(s.cfg.LatticeURL+"/market/bids", &resp); err != nil {
		return err
	}
	for _, bid := range resp.Bids {
		if bid.Status != "OPEN" || bid.Magnet == "" {
			continue
		}
		infoHash := magnetInfoHash(bid.Magnet)
		s.mu.RLock()
		_, alreadyTracking := s.torrents[infoHash]
		s.mu.RUnlock()
		if alreadyTracking {
			continue
		}
		s.trackTorrent(TorrentRecord{Magnet: bid.Magnet, InfoHash: infoHash, Name: "market-bid-" + shortHash(bid.ID), AddedAt: time.Now().UnixMilli(), Source: "market-bid", Accepted: true})
		if err := s.acceptBidOnLattice(bid); err != nil {
			log.Printf("[go-supertorrent] failed to accept bid %s: %v", shortHash(bid.ID), err)
		}
	}
	return nil
}

func (s *SuperTorrentService) acceptBidOnLattice(bid Bid) error {
	frontier, balance, height, err := s.fetchFrontier(s.wallet.PublicKey)
	if err != nil {
		return err
	}
	if frontier == nil {
		return fmt.Errorf("wallet not initialized on lattice")
	}
	baseHash := *frontier
	challenge := parseChallenge(baseHash)
	infoHash := magnetInfoHash(coreArcadeAnchors[0].Magnet)
	chunkHash := hashString(infoHash + strconv.Itoa(challenge))
	now := time.Now().UnixMilli()
	block := &Block{Type: "accept_bid", Account: s.wallet.PublicKey, Previous: frontier, Balance: balance + bid.Amount, StakedBalance: 0, Height: height + 1, Link: bid.ID, Spora: &SporaProof{InfoHash: infoHash, Challenge: challenge, ChunkHash: chunkHash}, Timestamp: now}
	signBlock(block, s.wallet.PrivateKey)
	var resp APIResponse
	if err := s.postJSON(s.cfg.LatticeURL+"/process", map[string]interface{}{"block": block}, &resp); err != nil {
		return err
	}
	if !resp.Success {
		return fmt.Errorf("%s", resp.Error)
	}
	return nil
}

func (s *SuperTorrentService) handleRoot(w http.ResponseWriter, r *http.Request) {
	if websocket.IsWebSocketUpgrade(r) {
		s.handleMatchmakingWebSocket(w, r)
		return
	}
	s.writeServiceStatus(w)
}

func (s *SuperTorrentService) handleStatus(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/status")
}

func (s *SuperTorrentService) writeServiceStatus(w http.ResponseWriter) {
	// IDEAS #13 slice 5: report the live seeding seam. Additive-only —
	// ActiveSeeder() still serves the WebRTC bridge, so the supernode seeds
	// exactly as before and the BT-wire track stays behind IsBTWireEnabled().
	active := ActiveSeeder()
	writeJSON(w, http.StatusOK, map[string]interface{}{"status": "online", "service": "Go SuperTorrent control plane", "version": "0.3.0-go", "wallet": s.wallet.PublicKey, "seedingTransport": active.TransportKind(), "seeding": DescribeSeedingTransports()})
}

func (s *SuperTorrentService) handleMatchmakingWebSocket(w http.ResponseWriter, r *http.Request) {
	conn, err := s.upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("[go-supertorrent] websocket upgrade failed: %v", err)
		return
	}
	player := &MatchConnection{conn: conn}
	defer s.disconnectPlayer(player)

	for {
		var message SignalMessage
		if err := conn.ReadJSON(&message); err != nil {
			return
		}
		switch message.Type {
		case "FIND_MATCH":
			player.roomID = message.RoomID
			if player.roomID == "" {
				player.roomID = "default"
			}
			player.publicKey = message.PublicKey
			player.trust = s.getTrustScore(player.publicKey)

			// Trust-Based Isolation (Shadow Banning)
			if player.trust < 50.0 {
				player.roomID = "quarantine_" + player.roomID
				log.Printf("[Signaling] Quarantining low-trust node: %s (Trust: %.2f)", player.publicKey[:8], player.trust)
			}

			s.queueOrMatchPlayer(player)
		case "SIGNAL":
			if player.opponent != nil {
				_ = player.opponent.conn.WriteJSON(SignalMessage{Type: "SIGNAL", Signal: message.Signal})
			}
		}
	}
}

func (s *SuperTorrentService) getTrustScore(account string) float64 {
	if account == "" {
		return 100.0
	}
	resp, err := s.httpClient.Get(s.cfg.LatticeURL + "/status")
	if err != nil {
		return 100.0
	}
	defer resp.Body.Close()
	var status struct {
		TrustScores map[string]float64 `json:"trustScores"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&status); err != nil {
		return 100.0
	}
	if score, ok := status.TrustScores[account]; ok {
		return score
	}
	return 100.0
}

func (s *SuperTorrentService) queueOrMatchPlayer(player *MatchConnection) {
	s.matchMu.Lock()
	defer s.matchMu.Unlock()

	waiting := s.waitingPlayers[player.roomID]
	if waiting != nil && waiting != player {
		delete(s.waitingPlayers, player.roomID)
		waiting.opponent = player
		player.opponent = waiting
		_ = waiting.conn.WriteJSON(SignalMessage{Type: "MATCH_FOUND", Initiator: true, RoomID: player.roomID})
		_ = player.conn.WriteJSON(SignalMessage{Type: "MATCH_FOUND", Initiator: false, RoomID: player.roomID})
		return
	}

	s.waitingPlayers[player.roomID] = player
}

func (s *SuperTorrentService) disconnectPlayer(player *MatchConnection) {
	s.matchMu.Lock()
	if s.waitingPlayers[player.roomID] == player {
		delete(s.waitingPlayers, player.roomID)
	}
	opponent := player.opponent
	if opponent != nil {
		opponent.opponent = nil
	}
	s.matchMu.Unlock()

	if opponent != nil {
		_ = opponent.conn.WriteJSON(SignalMessage{Type: "OPPONENT_DISCONNECTED"})
	}
	_ = player.conn.Close()
}

func (s *SuperTorrentService) trackTorrent(record TorrentRecord) {
	s.mu.Lock()
	s.torrents[record.InfoHash] = &record
	s.mu.Unlock()
	_ = s.saveTorrents()
}

func (s *SuperTorrentService) removeTorrent(infoHash string) {
	s.mu.Lock()
	delete(s.torrents, infoHash)
	s.mu.Unlock()
	_ = s.saveTorrents()
}

func (s *SuperTorrentService) proxyGameServerRequest(w http.ResponseWriter, r *http.Request, path string) {
	targetURL := strings.TrimRight(s.cfg.GameServerURL, "/") + path
	var body io.Reader
	if r.Body != nil {
		payload, err := io.ReadAll(r.Body)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": err.Error()})
			return
		}
		body = strings.NewReader(string(payload))
	}
	proxyReq, err := http.NewRequest(r.Method, targetURL, body)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]interface{}{"error": err.Error()})
		return
	}
	proxyReq.Header.Set("Content-Type", r.Header.Get("Content-Type"))
	resp, err := s.httpClient.Do(proxyReq)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]interface{}{"error": err.Error()})
		return
	}
	defer resp.Body.Close()
	for key, values := range resp.Header {
		if strings.EqualFold(key, "Access-Control-Allow-Origin") ||
			strings.EqualFold(key, "Access-Control-Allow-Methods") ||
			strings.EqualFold(key, "Access-Control-Allow-Headers") {
			continue
		}
		for _, value := range values {
			w.Header().Add(key, value)
		}
	}
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, resp.Body)
}

func (s *SuperTorrentService) handleProxyBankroll(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/bankroll")
}
func (s *SuperTorrentService) handleProxyMint(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/mint")
}
func (s *SuperTorrentService) handleProxyBurn(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/burn")
}
func (s *SuperTorrentService) handleProxyTransactions(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/transactions")
}
func (s *SuperTorrentService) handleProxyFHEOracle(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/fhe-oracle")
}
func (s *SuperTorrentService) handleProxySubmitProof(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/submit-proof")
}
func (s *SuperTorrentService) handleProxyVitality(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/sdk/v1/vitality")
}
func (s *SuperTorrentService) handleProxyMarketBid(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/market/bid")
}
func (s *SuperTorrentService) handleProxyMarketAccept(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/market/accept")
}
func (s *SuperTorrentService) handleProxyMarketBids(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/market/bids")
}
func (s *SuperTorrentService) handleProxyOracleAudits(w http.ResponseWriter, r *http.Request) {
	s.proxyGameServerRequest(w, r, "/oracle/audits")
}

func (s *SuperTorrentService) simulateDownloadProgress() {
	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()
	for range ticker.C {
		s.mu.Lock()
		for _, torrent := range s.torrents {
			if torrent.Source == "manual" && torrent.Size == 0 {
				// Initialize size for manual torrents
				torrent.Size = 1024 * 1024 * 10 // 10 MB
			}
		}
		s.mu.Unlock()
	}
}

func (s *SuperTorrentService) handleStats(w http.ResponseWriter, r *http.Request) {
	s.mu.RLock()
	torrents := make([]map[string]interface{}, 0, len(s.torrents))
	var totalSize int64
	for _, torrent := range s.torrents {
		progress := 1.0
		if torrent.Source == "manual" {
			// Simulate progress based on AddedAt
			elapsed := time.Now().UnixMilli() - torrent.AddedAt
			progress = float64(elapsed) / 60000.0 // 1 minute to "download"
			if progress > 1.0 {
				progress = 1.0
			}
		}
		torrents = append(torrents, map[string]interface{}{"infoHash": torrent.InfoHash, "name": torrent.Name, "progress": progress, "peers": 0, "totalSize": torrent.Size, "source": torrent.Source})
		if progress >= 1.0 {
			totalSize += torrent.Size
		}
	}
	s.mu.RUnlock()
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"address": s.nodeID,
		"wallet":  s.wallet.PublicKey,
		"uptime":  time.Since(s.started).Seconds(),
		"network": map[string]interface{}{"downloadSpeed": 0, "uploadSpeed": 0, "peers": 0},
		"storage": map[string]interface{}{"totalSize": totalSize, "torrents": torrents},
	})
}

func (s *SuperTorrentService) handleAddTorrent(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"error": "method not allowed"})
		return
	}
	var req struct {
		Magnet string `json:"magnet"`
		Name   string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Magnet == "" {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "magnet link required"})
		return
	}
	infoHash := magnetInfoHash(req.Magnet)
	s.trackTorrent(TorrentRecord{Magnet: req.Magnet, InfoHash: infoHash, Name: firstNonEmpty(req.Name, "tracked-"+infoHash[:12]), AddedAt: time.Now().UnixMilli(), Source: "manual", Accepted: true})
	writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "status": "tracked", "infoHash": infoHash})
}

func (s *SuperTorrentService) handleRemoveTorrent(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"error": "method not allowed"})
		return
	}
	var req struct {
		InfoHash string `json:"infoHash"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.InfoHash == "" {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "infoHash required"})
		return
	}
	s.removeTorrent(req.InfoHash)
	writeJSON(w, http.StatusOK, map[string]interface{}{"success": true})
}

func (s *SuperTorrentService) handleUploadShard(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"error": "method not allowed"})
		return
	}
	var req ShardUploadRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Hash == "" || req.Data == "" {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "hash and data required"})
		return
	}
	decoded, err := base64.StdEncoding.DecodeString(req.Data)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "invalid base64 shard data"})
		return
	}
	shardPath := filepath.Join(s.cfg.ShardsDir, req.Hash)
	if err := os.WriteFile(shardPath, decoded, 0o644); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]interface{}{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "hash": req.Hash, "size": len(decoded), "url": publicURLForPath(r, "/shards/"+req.Hash)})
}

func (s *SuperTorrentService) handlePublishManifest(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"error": "method not allowed"})
		return
	}
	var req ManifestPublishRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Manifest == nil {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "manifest required"})
		return
	}
	manifestID, _ := req.Manifest["manifestId"].(string)
	if manifestID == "" {
		manifestID = "manifest-" + shortHash(strconv.FormatInt(time.Now().UnixNano(), 10))
		req.Manifest["manifestId"] = manifestID
	}
	manifestPath := filepath.Join(s.cfg.ManifestsDir, manifestID+".json")
	manifestURL := publicURLForPath(r, "/manifests/"+manifestID)
	if _, ok := req.Manifest["locator"]; !ok {
		req.Manifest["locator"] = "bobtorrent://manifest/" + manifestID
	}
	if manifestURLRaw, ok := req.Manifest["manifestUrl"].(string); !ok || manifestURLRaw == "" {
		req.Manifest["manifestUrl"] = manifestURL
	} else if strings.HasPrefix(manifestURLRaw, "/") {
		req.Manifest["manifestUrl"] = publicURLForPath(r, manifestURLRaw)
	}
	data, _ := json.MarshalIndent(req.Manifest, "", "  ")
	if err := os.WriteFile(manifestPath, data, 0o644); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]interface{}{"error": err.Error()})
		return
	}

	s.mu.Lock()
	s.manifests[manifestID] = req.Manifest
	s.mu.Unlock()
	_ = s.saveManifests()

	writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "id": manifestID, "locator": req.Manifest["locator"], "manifestUrl": req.Manifest["manifestUrl"], "manifest": req.Manifest})
}

func (s *SuperTorrentService) handleListManifests(w http.ResponseWriter, r *http.Request) {
	s.mu.RLock()
	manifests := make([]map[string]interface{}, 0, len(s.manifests))
	for _, m := range s.manifests {
		manifests = append(manifests, m)
	}
	s.mu.RUnlock()
	writeJSON(w, http.StatusOK, map[string]interface{}{"manifests": manifests})
}

func (s *SuperTorrentService) handleGetManifest(w http.ResponseWriter, r *http.Request) {
	manifestID := strings.TrimPrefix(r.URL.Path, "/manifests/")
	if manifestID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "manifest id required"})
		return
	}

	s.mu.RLock()
	manifest, ok := s.manifests[manifestID]
	s.mu.RUnlock()

	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]interface{}{"error": "manifest not found"})
		return
	}

	writeJSON(w, http.StatusOK, manifest)
}

func (s *SuperTorrentService) handleGetShard(w http.ResponseWriter, r *http.Request) {
	hash := strings.TrimPrefix(r.URL.Path, "/shards/")
	if hash == "" {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "shard hash required"})
		return
	}
	data, err := os.ReadFile(filepath.Join(s.cfg.ShardsDir, hash))
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]interface{}{"error": "shard not found"})
		return
	}
	w.Header().Set("Content-Type", "application/octet-stream")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}

func (s *SuperTorrentService) handleUpload(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"error": "method not allowed"})
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "no file uploaded"})
		return
	}
	defer file.Close()
	storedPath, size, infoHash, err := saveUploadedFile(file, header, s.cfg.UploadsDir)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]interface{}{"error": err.Error()})
		return
	}
	magnet := "magnet:?xt=urn:btih:" + infoHash
	s.trackTorrent(TorrentRecord{Magnet: magnet, InfoHash: infoHash, Name: header.Filename, Size: size, AddedAt: time.Now().UnixMilli(), Source: storedPath, Accepted: true})
	writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "name": header.Filename, "magnet": magnet, "infoHash": infoHash, "size": size})
}

func (s *SuperTorrentService) handleVerifyAttestation(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]interface{}{"error": "method not allowed"})
		return
	}
	var req struct {
		Kind    string `json:"kind"`
		URL     string `json:"url"`
		Account string `json:"account"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "invalid payload"})
		return
	}

	// Simulated Zero-Trust Verification
	// In production, this would perform cryptographic or scraping checks
	log.Printf("[Verifier] Verifying %s attestation for %s: %s", req.Kind, req.Account[:8], req.URL)
	time.Sleep(500 * time.Millisecond)

	writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "message": "Attestation verified"})
}

func (s *SuperTorrentService) handleSpora(w http.ResponseWriter, r *http.Request) {
	challenge := strings.TrimPrefix(r.URL.Path, "/spora/")
	if challenge == "" {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "challenge required"})
		return
	}

	coreAnchor := coreArcadeAnchors[0]
	infoHash := magnetInfoHash(coreAnchor.Magnet)

	s.mu.RLock()
	_, tracking := s.torrents[infoHash]
	s.mu.RUnlock()

	if !tracking {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "Supernode is not tracking the Core Arcade Anchor. SPoRA failed."})
		return
	}

	// Callers send the challenge as a DECIMAL string (frontend:
	// parseInt(prevHash.substr(0, 8), 16)). Echo that same decimal value back;
	// re-parsing the digits as hex (atoiDefault) inflated it and made every
	// lattice SPoRA check fail with a challenge mismatch (v8.117.1).
	challengeNum, err := strconv.Atoi(challenge)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]interface{}{"error": "challenge must be a decimal integer"})
		return
	}
	chunkHash := hashString(infoHash + challenge)
	writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "spora": map[string]interface{}{"infoHash": infoHash, "challenge": challengeNum, "chunkHash": chunkHash}})
}

func saveUploadedFile(file multipart.File, header *multipart.FileHeader, uploadsDir string) (string, int64, string, error) {
	tempPath := filepath.Join(uploadsDir, fmt.Sprintf("%d_%s", time.Now().UnixNano(), filepath.Base(header.Filename)))
	out, err := os.Create(tempPath)
	if err != nil {
		return "", 0, "", err
	}
	defer out.Close()
	hasher := sha256.New()
	written, err := io.Copy(io.MultiWriter(out, hasher), file)
	if err != nil {
		return "", 0, "", err
	}
	return tempPath, written, hex.EncodeToString(hasher.Sum(nil)), nil
}

func (s *SuperTorrentService) fetchPending(account string) ([]PendingTx, error) {
	var resp APIResponse
	if err := s.getJSON(s.cfg.LatticeURL+"/pending/"+account, &resp); err != nil {
		return nil, err
	}
	return resp.Pending, nil
}

func (s *SuperTorrentService) fetchFrontier(account string) (*string, float64, int, error) {
	var body map[string]interface{}
	if err := s.getJSON(s.cfg.LatticeURL+"/frontier/"+account, &body); err != nil {
		return nil, 0, 0, err
	}
	frontierRaw, _ := body["frontier"].(string)
	if frontierRaw == "" {
		return nil, 0, 0, nil
	}
	balance, _ := body["balance"].(float64)
	heightFloat, _ := body["height"].(float64)
	return &frontierRaw, balance, int(heightFloat), nil
}

func (s *SuperTorrentService) getJSON(url string, target interface{}) error {
	resp, err := s.httpClient.Get(url)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return json.NewDecoder(resp.Body).Decode(target)
}

func (s *SuperTorrentService) postJSON(url string, payload interface{}, target interface{}) error {
	body, _ := json.Marshal(payload)
	resp, err := s.httpClient.Post(url, "application/json", strings.NewReader(string(body)))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	return json.NewDecoder(resp.Body).Decode(target)
}

func signBlock(block *Block, privateKeyBase58 string) {
	block.Hash = calculateHash(block)
	privBytes, _ := base58.Decode(privateKeyBase58)
	block.Signature = base58.Encode(ed25519.Sign(ed25519.PrivateKey(privBytes), []byte(block.Hash)))
}

func calculateHash(block *Block) string {
	sporaJSON, _ := json.Marshal(block.Spora)
	payloadJSON, _ := json.Marshal(block.Payload)
	prev := ""
	if block.Previous != nil {
		prev = *block.Previous
	}
	data := block.Type + block.Account + prev + FormatJS(block.Balance) + FormatJS(block.StakedBalance) + strconv.Itoa(block.Height) + block.Link + string(sporaJSON) + string(payloadJSON)
	return hashString(data)
}

func FormatJS(f float64) string {
	if f == 0 {
		return "0"
	}
	abs := math.Abs(f)
	if abs >= 1e21 || abs < 1e-6 {
		s := strconv.FormatFloat(f, 'e', -1, 64)
		parts := strings.Split(s, "e")
		exp, _ := strconv.Atoi(parts[1])
		if exp > 0 {
			return parts[0] + "e+" + strconv.Itoa(exp)
		}
		return parts[0] + "e" + strconv.Itoa(exp)
	}
	return strconv.FormatFloat(f, 'f', -1, 64)
}

func magnetInfoHash(magnet string) string {
	marker := "urn:btih:"
	idx := strings.Index(magnet, marker)
	if idx >= 0 {
		remaining := magnet[idx+len(marker):]
		if cut := strings.Index(remaining, "&"); cut >= 0 {
			remaining = remaining[:cut]
		}
		return remaining
	}
	return hashString(magnet)[:40]
}

func shortHash(value string) string {
	h := hashString(value)
	if len(h) < 10 {
		return h
	}
	return h[:10]
}

func parseChallenge(baseHash string) int { return atoiDefault(baseHash[:8]) }
func atoiDefault(v string) int           { n, _ := strconv.ParseInt(v, 16, 64); return int(n) }
func hashString(value string) string {
	sum := sha256.Sum256([]byte(value))
	return hex.EncodeToString(sum[:])
}
func envOrDefault(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
func firstNonEmpty(values ...string) string {
	for _, value := range values {
		if value != "" {
			return value
		}
	}
	return ""
}

func publicURLForPath(r *http.Request, p string) string {
	scheme := "http"
	if r.TLS != nil {
		scheme = "https"
	}
	host := r.Host
	if host == "" {
		host = "localhost"
	}
	return scheme + "://" + host + p
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		applyCORS(w, r)
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *SuperTorrentService) handlePeers(w http.ResponseWriter, r *http.Request) {
	// Standardize peer exchange for decentralized discovery
	s.mu.RLock()
	defer s.mu.RUnlock()

	// For now, return a list of known lattice peers to facilitate mesh building
	resp, err := s.httpClient.Get(s.cfg.LatticeURL + "/peers")
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]interface{}{"error": "Lattice peers unavailable"})
		return
	}
	defer resp.Body.Close()

	for key, values := range resp.Header {
		for _, value := range values {
			w.Header().Add(key, value)
		}
	}
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, resp.Body)
}
