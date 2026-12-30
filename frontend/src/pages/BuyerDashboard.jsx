import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import { getProductImageUrl } from "../productImages";
import "./BuyerDashboard.css";
import ProfileGreeting from "../ProfileGreeting";
import LogoutButton from "../LogoutButton";

const BuyerDashboard = () => {
  const [auctions, setAuctions] = useState([]);
  const [bids, setBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedWonAuction, setSelectedWonAuction] = useState(null);
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");
  const currentRole = currentUser?.role;
  const navigate = useNavigate();

  useEffect(() => {
    if (!currentRole) {
      navigate("/login");
      return;
    }

    if (currentRole !== "buyer") {
      navigate(currentRole === "seller" ? "/seller-dashboard" : "/login");
      return;
    }

    let mounted = true;

    const loadDashboard = async () => {
      try {
        const [auctionsResponse, bidsResponse] = await Promise.all([
          API.get("/auctions"),
          API.get("/bids/user"),
        ]);

        if (!mounted) return;
        setAuctions(Array.isArray(auctionsResponse.data) ? auctionsResponse.data : []);
        setBids(Array.isArray(bidsResponse.data) ? bidsResponse.data : []);
      } catch (err) {
        console.error("Buyer dashboard data error:", err);
        if (mounted) setError("Unable to load your auction activity. Please try again.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadDashboard();

    const notificationRefresh = setInterval(async () => {
      try {
        const bidsResponse = await API.get("/bids/user");
        if (mounted) {
          setBids(Array.isArray(bidsResponse.data) ? bidsResponse.data : []);
        }
      } catch (err) {
        console.error("Buyer notifications refresh error:", err);
      }
    }, 10000);

    return () => {
      mounted = false;
      clearInterval(notificationRefresh);
    };
  }, [currentRole, navigate]);

  const formatPrice = (amount) =>
    amount == null ? "Not available" : `₹${Number(amount).toLocaleString("en-IN")}`;

  const getAuctionTitle = (auction) => auction?.productId?.title || "Untitled auction";

  const getCurrentBid = (auction) =>
    auction?.highestBid > 0
      ? auction.highestBid
      : auction?.startingBid ?? auction?.reservePrice;

  const getImageUrl = (auction) => getProductImageUrl(auction?.productId);

  const activeBids = [];
  const activeAuctionIds = new Set();
  bids.forEach((bid) => {
    const auction = bid.auctionId;
    const auctionId = auction?._id;
    if (auction?.status === "active" && auctionId && !activeAuctionIds.has(auctionId)) {
      activeAuctionIds.add(auctionId);
      activeBids.push(bid);
    }
  });

  const wonAuctions = [];
  const wonAuctionIds = new Set();
  bids.forEach((bid) => {
    const auction = bid.auctionId;
    const auctionId = auction?._id;
    if (bid.isWinningBid && auctionId && !wonAuctionIds.has(auctionId)) {
      wonAuctionIds.add(auctionId);
      wonAuctions.push({ auction, bid });
    }
  });

  const activeAuctions = auctions
    .filter((auction) => auction.status === "active")
    .sort((left, right) =>
      Number(Boolean(right.featured)) - Number(Boolean(left.featured)) ||
      new Date(right.createdAt || right.startTime || 0) -
        new Date(left.createdAt || left.startTime || 0)
    );
  const recommendedAuctions = activeAuctions
    .filter((auction) => !activeAuctionIds.has(auction._id))
    .slice(0, 3);
  const bidHistory = [...bids]
    .filter((bid) => Number.isFinite(Number(bid.bidAmount)))
    .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt));
  const bidAmounts = bidHistory.map((bid) => Number(bid.bidAmount));
  const lowestBid = bidAmounts.length ? Math.min(...bidAmounts) : 0;
  const highestBid = bidAmounts.length ? Math.max(...bidAmounts) : 1;
  const bidTrendPoints = bidHistory.map((bid, index) => {
    const x = bidHistory.length === 1 ? 320 : 24 + (index / (bidHistory.length - 1)) * 592;
    const y = 172 - ((Number(bid.bidAmount) - lowestBid) / Math.max(highestBid - lowestBid, 1)) * 132;
    return `${x},${y}`;
  }).join(" ");
  const formatAuctionType = (type) =>
    (type || "traditional").replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <div className="dashboard">
      {/* Header */}
      <header className="header">
        <h1>AuctionX</h1>
        <ProfileGreeting user={currentUser} />
        <nav>
          <ul>
            <li><Link to="/auctions">Browse Auctions</Link></li>
            <li><a href="#my-bids">My Bids</a></li>
            <li><a href="#notifications">Notifications ({wonAuctions.length})</a></li>
          </ul>
        </nav>
        <LogoutButton />
      </header>

      {/* Welcome + Summary */}
      <section className="summary">
        <div className="dashboard-welcome">
          <div>
            <p className="dashboard-eyebrow">YOUR AUCTION DESK</p>
            <h2>Welcome back, {currentUser?.name || "Buyer"}</h2>
            <p>Keep an eye on your offers and discover what’s moving.</p>
          </div>
          <Link className="dashboard-primary-link" to="/auctions">Explore live auctions <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="summary-boxes">
          <div className="box"><span>Active auctions</span><strong>{activeBids.length}</strong><small>you’re bidding on</small></div>
          <div className="box"><span>Auction wins</span><strong>{wonAuctions.length}</strong><small>won items</small></div>
          <div className="box"><span>Total bids</span><strong>{bids.length}</strong><small>offers placed</small></div>
        </div>
      </section>

      <section className="notifications" id="notifications" aria-label="Auction notifications">
        <h3>Notifications</h3>
        {wonAuctions.length === 0 ? (
          <p>No new auction wins.</p>
        ) : (
          wonAuctions.map(({ auction, bid }) => (
            <button
              className="notification-item"
              key={auction._id}
              type="button"
              onClick={() => setSelectedWonAuction({ auction, bid })}
            >
              Congratulations! You won {getAuctionTitle(auction)} for {formatPrice(bid.bidAmount)}.
              <span>View win details</span>
            </button>
          ))
        )}
      </section>

      {/* Panels */}
      <section className="panels">
        <div className="panel" id="my-bids">
          <h3>Your Active Bids</h3>
          {loading ? (
            <p>Loading your bids...</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : activeBids.length === 0 ? (
            <p>You have no bids on active auctions.</p>
          ) : activeBids.map((bid) => (
            <div className="item" key={bid._id}>
              <div>
                <h4>{getAuctionTitle(bid.auctionId)}</h4>
                <p>Your bid: {formatPrice(bid.bidAmount)}</p>
                <p>{bid.auctionId?.auctionType === "sealed" ? "Other offers are sealed" : bid.auctionId?.auctionType === "reverse" ? "Current lowest bid" : "Current highest bid"}: {bid.auctionId?.auctionType === "sealed" ? "Hidden" : formatPrice(getCurrentBid(bid.auctionId))}</p>
              </div>
              <button type="button" onClick={() => navigate(`/auctions/${bid.auctionId._id}`)}>
                {bid.auctionId?.auctionType === "sealed" ? "View offer" : bid.auctionId?.auctionType === "reverse" ? "Improve offer" : "Increase bid"}
              </button>
            </div>
          ))}
        </div>

        <div className="panel">
          <h3>Won Auctions</h3>
          {loading ? (
            <p>Loading won auctions...</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : wonAuctions.length === 0 ? (
            <p>No won auctions yet.</p>
          ) : wonAuctions.map(({ auction, bid }) => (
            <div className="item" key={auction._id}>
              <div>
                <h4>{getAuctionTitle(auction)}</h4>
                <p>Winning bid: {formatPrice(bid.bidAmount)}</p>
              </div>
              <button type="button" onClick={() => navigate(`/auctions/${auction._id}`)}>
                View Details
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="bid-history-section" id="bid-history" aria-labelledby="bid-history-title">
        <div className="bid-history-heading">
          <div>
            <p className="dashboard-eyebrow">YOUR ACTIVITY</p>
            <h3 id="bid-history-title">Bid history</h3>
            <p>A timeline of the offers you’ve placed, from first bid to latest.</p>
          </div>
          <span className="history-count">{bidHistory.length} {bidHistory.length === 1 ? "bid" : "bids"}</span>
        </div>
        {loading ? (
          <p>Loading your bid history…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : bidHistory.length === 0 ? (
          <div className="bid-history-empty">
            <span aria-hidden="true">↗</span>
            <p>Your bid timeline will appear here after your first offer.</p>
            <Link to="/auctions">Browse auctions</Link>
          </div>
        ) : (
          <>
            <div className="bid-trend-card">
              <div className="bid-trend-labels">
                <span>Bid progression</span>
                <strong>{formatPrice(bidHistory[bidHistory.length - 1].bidAmount)}</strong>
              </div>
              <svg className="bid-trend-chart" viewBox="0 0 640 190" role="img" aria-label="Chart showing your bid amounts over time">
                <line x1="24" y1="172" x2="616" y2="172" />
                <line x1="24" y1="106" x2="616" y2="106" />
                <line x1="24" y1="40" x2="616" y2="40" />
                {bidHistory.length > 1 && <polyline points={bidTrendPoints} />}
                {bidHistory.map((bid, index) => {
                  const x = bidHistory.length === 1 ? 320 : 24 + (index / (bidHistory.length - 1)) * 592;
                  const y = 172 - ((Number(bid.bidAmount) - lowestBid) / Math.max(highestBid - lowestBid, 1)) * 132;
                  return <circle key={bid._id} cx={x} cy={y} r="4.5"><title>{formatPrice(bid.bidAmount)}</title></circle>;
                })}
              </svg>
              <div className="bid-trend-dates">
                <span>{new Date(bidHistory[0].createdAt).toLocaleDateString()}</span>
                <span>{new Date(bidHistory[bidHistory.length - 1].createdAt).toLocaleDateString()}</span>
              </div>
            </div>
            <div className="bid-history-table-wrap">
              <table className="bid-history-table">
                <thead>
                  <tr><th>Item</th><th>Auction</th><th>Your offer</th><th>Placed</th><th>Outcome</th><th /></tr>
                </thead>
                <tbody>
                  {[...bidHistory].reverse().map((bid) => {
                    const auction = bid.auctionId;
                    const auctionTitle = getAuctionTitle(auction);
                    return (
                      <tr key={bid._id}>
                        <td><strong>{auctionTitle}</strong></td>
                        <td><span className="bid-type-pill">{formatAuctionType(auction?.auctionType)}</span></td>
                        <td className="history-amount">{formatPrice(bid.bidAmount)}</td>
                        <td>{bid.createdAt ? new Date(bid.createdAt).toLocaleString() : "—"}</td>
                        <td><span className={`bid-outcome ${bid.isWinningBid ? "is-winning" : auction?.status === "closed" ? "is-closed" : "is-live"}`}>{bid.isWinningBid ? "Won" : auction?.status === "closed" ? "Closed" : "In progress"}</span></td>
                        <td>{auction?._id && <Link to={`/auctions/${auction._id}`}>View</Link>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Recommended Auctions */}
      <section className="recommended">
        <h3>Recommended Auctions</h3>
        {loading ? (
          <p>Loading active auctions...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : recommendedAuctions.length ? (
          <div className="auction-grid">
            {recommendedAuctions.map((auction) => (
            <div className="auction-card" key={auction._id}>
              <img
                className="image-placeholder"
                src={getImageUrl(auction)}
                alt={getAuctionTitle(auction)}
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
              <h4>{getAuctionTitle(auction)}</h4>
              <p>Current bid: {formatPrice(getCurrentBid(auction))}</p>
              <p>Ends: {auction.endTime ? new Date(auction.endTime).toLocaleString() : "Not specified"}</p>
              <button type="button" onClick={() => navigate(`/auctions/${auction._id}`)}>
                Place Bid
              </button>
            </div>
            ))}
          </div>
        ) : (
          <p>No other active auctions are available right now.</p>
        )}
      </section>

      {/* Call to Action */}
      <section className="cta-section">
        <h3>Looking for something else?</h3>
        <p>Browse every active auction currently available.</p>
        <button className="cta" type="button" onClick={() => navigate("/auctions")}>
          Browse All Auctions
        </button>
      </section>

      {selectedWonAuction && (
        <div className="win-modal-backdrop" role="presentation">
          <section
            className="win-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="win-modal-title"
          >
            <button
              className="win-modal-close"
              type="button"
              aria-label="Close win details"
              onClick={() => setSelectedWonAuction(null)}
            >
              ×
            </button>
            <h2 id="win-modal-title">Congratulations! You won an auction!</h2>
            <p><strong>Item:</strong> {getAuctionTitle(selectedWonAuction.auction)}</p>
            <p><strong>Winning bid:</strong> {formatPrice(selectedWonAuction.bid.bidAmount)}</p>
            <p>
              <strong>Auction ended:</strong>{" "}
              {selectedWonAuction.auction.endTime
                ? new Date(selectedWonAuction.auction.endTime).toLocaleString()
                : "Not specified"}
            </p>
            <button
              type="button"
              onClick={() => {
                const auctionId = selectedWonAuction.auction._id;
                setSelectedWonAuction(null);
                navigate(`/auctions/${auctionId}`);
              }}
            >
              View Auction Details
            </button>
          </section>
        </div>
      )}

      {/* Footer */}
      <footer>
        <p>© {new Date().getFullYear()} AuctionX. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default BuyerDashboard;
