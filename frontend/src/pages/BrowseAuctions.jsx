import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import API from "../api";
import { getProductImageUrl } from "../productImages";
import "./BrowseAuctions.css";
import ProfileGreeting from "../ProfileGreeting";
import LogoutButton from "../LogoutButton";

const formatPrice = (price) =>
  price != null ? `₹${Number(price).toLocaleString("en-IN")}` : "Not available";

const formatAuctionType = (type) =>
  type.replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const getTimeRemaining = (endTime) => {
  if (!endTime) return "End time unavailable";

  const remaining = new Date(endTime).getTime() - Date.now();
  if (remaining <= 0) return "Ending soon";

  const hours = Math.floor(remaining / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) return `${days}d ${hours % 24}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(minutes, 1)}m left`;
};

const BrowseAuctions = () => {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedTypes, setSelectedTypes] = useState([]);
  const [maxPrice, setMaxPrice] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategories = searchParams.getAll("category");
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");

  useEffect(() => {
    const fetchAuctions = async () => {
      try {
        const res = await API.get("/auctions");
        const active = Array.isArray(res.data)
          ? res.data.filter((auction) => auction.status === "active")
          : [];

        setAuctions(active);
      } catch (err) {
        console.error("Error fetching active auctions:", err);
        setError("Unable to load active auctions. Please try again later.");
      } finally {
        setLoading(false);
      }
    };

    fetchAuctions();
  }, []);

  const categories = [...new Set(
    auctions.map((auction) => auction.productId?.category).filter(Boolean)
  )].sort();
  const auctionTypes = [...new Set(
    auctions.map((auction) => auction.auctionType).filter(Boolean)
  )].sort();
  const highestPrice = Math.max(
    1,
    ...auctions.map((auction) =>
      Number(auction.highestBid) > 0
        ? Number(auction.highestBid)
        : Number(auction.startingBid ?? auction.reservePrice ?? 0)
    )
  );
  const priceLimit = maxPrice ?? highestPrice;

  const categoryIsSelected = (category) =>
    selectedCategories.some(
      (selected) => selected.toLowerCase() === category.toLowerCase()
    );

  const filteredAuctions = auctions.filter((auction) => {
    const title = auction.productId?.title || "Untitled Auction";
    const category = auction.productId?.category || "";
    const type = auction.auctionType || "";
    const currentBid = Number(auction.highestBid) > 0
      ? Number(auction.highestBid)
      : Number(auction.startingBid ?? auction.reservePrice ?? 0);

    return (
      (!search || `${title} ${category}`.toLowerCase().includes(search.toLowerCase())) &&
      (!selectedCategories.length || categoryIsSelected(category)) &&
      (!selectedTypes.length || selectedTypes.includes(type)) &&
      currentBid <= priceLimit
    );
  });

  const toggleFilter = (value, selected, setSelected) => {
    setSelected(
      selected.includes(value)
        ? selected.filter((item) => item !== value)
        : [...selected, value]
    );
  };

  const toggleCategory = (category) => {
    const nextCategories = categoryIsSelected(category)
      ? selectedCategories.filter(
          (selected) => selected.toLowerCase() !== category.toLowerCase()
        )
      : [...selectedCategories, category];
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete("category");
    nextCategories.forEach((value) => nextSearchParams.append("category", value));
    setSearchParams(nextSearchParams, { replace: true });
  };

  const clearFilters = () => {
    setSearch("");
    setSelectedTypes([]);
    setMaxPrice(null);
    const nextSearchParams = new URLSearchParams(searchParams);
    nextSearchParams.delete("category");
    setSearchParams(nextSearchParams, { replace: true });
  };

  const getCurrentBid = (auction) =>
    Number(auction.highestBid) > 0
      ? auction.highestBid
      : auction.startingBid ?? auction.reservePrice;

  const sellItemHref = currentUser?.role === "seller" ? "/add-listing" : "/register";

  return (
    <div className="browse-auctions-page">
      <header className="browse-auctions-header">
        <Link to="/" className="browse-logo" aria-label="AuctionX home">
          AuctionX
        </Link>

        <nav className="browse-nav" aria-label="Main navigation">
          <Link className="is-current" to="/auctions">Browse</Link>
          <Link to="/auctions">Live Auctions</Link>
          <Link to="/#how-it-works">How It Works</Link>
          {currentUser ? (
            <Link to={currentUser.role === "seller" ? "/seller-dashboard" : "/dashboard"}>
              My Account
            </Link>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </nav>

        <label className="browse-search">
          <span className="visually-hidden">Search auctions</span>
          <span className="browse-search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Search collections..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <div className="browse-account">
          <ProfileGreeting user={currentUser} />
          <Link className="browse-sell-button" to={sellItemHref}>
            {currentUser?.role === "seller" ? "Sell an item" : "Start selling"}
          </Link>
          <LogoutButton />
        </div>
      </header>

      <main className="browse-auctions-content">
        <aside className="auction-filters" aria-label="Auction filters">
          <div className="filter-heading">
            <h2>Filter</h2>
            <button type="button" onClick={clearFilters}>Clear all</button>
          </div>

          <fieldset className="filter-group">
            <legend>Categories</legend>
            {categories.length ? categories.map((category) => (
              <label className="filter-option" key={category}>
                <input
                  type="checkbox"
                  checked={categoryIsSelected(category)}
                  onChange={() => toggleCategory(category)}
                />
                <span>{category}</span>
              </label>
            )) : <p className="filter-note">Categories will appear here.</p>}
          </fieldset>

          <fieldset className="filter-group">
            <legend>Price range</legend>
            <div className="price-range-labels">
              <span>₹0</span>
              <span>{auctions.length ? formatPrice(priceLimit) : "Any price"}</span>
            </div>
            <input
              className="price-range-input"
              type="range"
              min="0"
              max={highestPrice}
              step={Math.max(1, Math.round(highestPrice / 100))}
              value={priceLimit}
              disabled={!auctions.length}
              aria-label="Maximum bid price"
              onChange={(event) => setMaxPrice(Number(event.target.value))}
            />
          </fieldset>

          <fieldset className="filter-group">
            <legend>Auction type</legend>
            {auctionTypes.length ? auctionTypes.map((type) => (
              <label className="filter-option" key={type}>
                <input
                  type="checkbox"
                  checked={selectedTypes.includes(type)}
                  onChange={() => toggleFilter(type, selectedTypes, setSelectedTypes)}
                />
                <span>{formatAuctionType(type)}</span>
              </label>
            )) : <p className="filter-note">No auction types available.</p>}
          </fieldset>
        </aside>

        <section className="auction-results" aria-labelledby="browse-title">
          <div className="browse-heading">
            <div>
              <p className="browse-eyebrow">A considered collection</p>
              <h1 id="browse-title">
                {selectedCategories.length === 1
                  ? `${selectedCategories[0]} Auctions`
                  : selectedCategories.length
                    ? "Filtered Auctions"
                    : "Live Auctions"}
              </h1>
              <p>Discover remarkable pieces from independent sellers and collectors.</p>
            </div>
            <p className="browse-result-count">
              <span>{loading ? "—" : filteredAuctions.length}</span> items
            </p>
          </div>

          {loading ? (
            <p className="browse-empty" role="status">Finding exceptional pieces...</p>
          ) : error ? (
            <p className="browse-empty" role="alert">{error}</p>
          ) : filteredAuctions.length === 0 ? (
            <div className="browse-empty-state">
              <span className="browse-empty-mark" aria-hidden="true">✳</span>
              <h2>{auctions.length ? "No pieces match those filters" : "The next discovery is yours"}</h2>
              <p>
                {auctions.length
                  ? "Try another search or clear your filters to see every live auction."
                  : "There are no live auctions at the moment. Check back soon or be the first to list something."}
              </p>
              {auctions.length > 0 && (
                <button type="button" className="browse-clear-button" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="browse-auction-grid">
              {filteredAuctions.map((auction) => {
                const title = auction.productId?.title || "Untitled Auction";
                const imageUrl = getProductImageUrl(auction.productId);
                const isSealedAuction = auction.auctionType === "sealed";
                const isReverseAuction = auction.auctionType === "reverse";
                const hasBids = Number(auction.bidCount) > 0;
                const bidLabel = isSealedAuction
                  ? "Private bidding"
                  : hasBids
                    ? isReverseAuction ? "Lowest offer" : "Current bid"
                    : "Starting price";

                return (
                  <article className="browse-auction-card" key={auction._id}>
                    <Link
                      className="browse-auction-artwork"
                      to={`/auctions/${auction._id}`}
                      aria-label={`View ${title}`}
                    >
                      <img
                        className="browse-auction-image"
                        src={imageUrl}
                        alt={title}
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                      <span className="auction-time">{getTimeRemaining(auction.endTime)}</span>
                      <span className="auction-favorite" aria-hidden="true">♡</span>
                      <span className="auction-live"><i /> Live auction</span>
                    </Link>

                    <div className="browse-auction-body">
                      <p className="auction-category-label">
                        {auction.productId?.category || "Curated collectible"}
                      </p>
                      <h2>{title}</h2>
                      <div className="auction-bid-row">
                        <div>
                          <span className="auction-bid-label">{bidLabel}</span>
                          <strong>{formatPrice(getCurrentBid(auction))}</strong>
                        </div>
                        <div className="auction-bid-action">
                          <span className="auction-bid-label">{isSealedAuction ? "Offers hidden" : `${auction.bidCount ?? auction.bids?.length ?? 0} bids`}</span>
                          <Link to={`/auctions/${auction._id}`}>View lot</Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default BrowseAuctions;
