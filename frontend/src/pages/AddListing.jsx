import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import API from "../api";
import { getCategoryImageUrl, getProductImageUrl } from "../productImages";
import "./AddListing.css";
import LogoutButton from "../LogoutButton";

const toLocalInput = (date) => {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return adjusted.toISOString().slice(0, 16);
};

const initialForm = () => {
  const now = new Date();
  return {
    title: "",
    category: "",
    auctionType: "traditional",
    description: "",
    condition: "good",
    quantity: 1,
    imageUrl: "",
    startingBid: "",
    buyNowPrice: "",
    reservePrice: "",
    bidIncrement: 1,
    startTime: toLocalInput(now),
    endTime: toLocalInput(new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)),
    autoExtend: false,
    featured: false,
  };
};

const auctionGuidance = {
  traditional: "Bidders compete by offering higher prices. The opening bid is the minimum accepted offer.",
  reverse: "Buyers compete to offer the lowest price. The opening bid is the maximum first offer.",
  sealed: "Offers stay private until the auction closes. Bidders cannot see competing offer amounts.",
};

const AddListing = () => {
  const [formData, setFormData] = useState(initialForm);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);
  const navigate = useNavigate();
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
    setMessage("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const start = new Date(formData.startTime);
    const end = new Date(formData.endTime);
    const openingBid = Number(formData.startingBid);
    const quantity = Number(formData.quantity);
    const increment = Number(formData.bidIncrement);

    if (!Number.isFinite(openingBid) || openingBid <= 0) {
      setMessage("Enter an opening price greater than zero.");
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      setMessage("Available quantity must be a whole number of at least one.");
      return;
    }
    if (!Number.isFinite(increment) || increment <= 0) {
      setMessage("Bid increment must be greater than zero.");
      return;
    }
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setMessage("Choose an end date and time after the auction start.");
      return;
    }
    if (formData.buyNowPrice && Number(formData.buyNowPrice) <= openingBid) {
      setMessage("Buy now price must be greater than the opening price.");
      return;
    }

    try {
      setSubmitting(true);
      setMessage("");
      await API.post("/auctions", {
        ...formData,
        title: formData.title.trim(),
        category: formData.category.trim(),
        quantity,
        startingBid: openingBid,
        reservePrice: formData.reservePrice ? Number(formData.reservePrice) : openingBid,
        buyNowPrice: formData.buyNowPrice ? Number(formData.buyNowPrice) : undefined,
        bidIncrement: increment,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        images: formData.imageUrl.trim() ? [formData.imageUrl.trim()] : [],
      });
      setCreated(true);
    } catch (error) {
      setMessage(error.response?.data?.message || "Could not create this listing. Check the details and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!currentUser || currentUser.role !== "seller") {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="add-listing">
      <header className="header">
        <Link to="/" className="add-listing-brand">AuctionX <span>SELLER STUDIO</span></Link>
        <nav aria-label="Seller navigation">
          <ul>
            <li><Link to="/seller-dashboard">Inventory</Link></li>
            <li><Link to="/auctions">Browse auctions</Link></li>
          </ul>
        </nav>
        <LogoutButton />
      </header>

      <main className="listing-layout">
        <aside className="listing-intro">
          <Link className="listing-back" to="/seller-dashboard">← Back to seller studio</Link>
          <p className="seller-eyebrow">CREATE A LISTING</p>
          <h1>Give your next find a great first impression.</h1>
          <p>Clear details and thoughtful pricing help the right bidders find your item.</p>
          <div className="listing-tip"><span aria-hidden="true">✦</span><div><strong>Good to know</strong><p>Your opening price sets the bidding rules. You can update inventory details from the seller studio.</p></div></div>
        </aside>

        {created ? (
          <section className="listing-success" role="status">
            <span className="listing-success-mark" aria-hidden="true">✓</span>
            <p className="seller-eyebrow">READY FOR BIDDERS</p>
            <h2>Your listing is live.</h2>
            <p>{formData.title} has been added to your inventory and auction floor.</p>
            <div>
              <button type="button" onClick={() => navigate("/seller-dashboard")}>Manage inventory</button>
              <button type="button" className="secondary-action" onClick={() => { setFormData(initialForm()); setCreated(false); }}>Add another item</button>
            </div>
          </section>
        ) : (
          <form className="listing-form" onSubmit={handleSubmit}>
            <div className="listing-form-heading">
              <p className="seller-eyebrow">PRODUCT DETAILS</p>
              <h2>Tell its story</h2>
              <p>Fields marked <span aria-hidden="true">*</span> are required.</p>
            </div>
            <div className="listing-field-grid">
              <label className="field-wide">Item title <span>*</span>
                <input name="title" value={formData.title} onChange={handleChange} maxLength="120" placeholder="e.g. Vintage film camera" required />
              </label>
              <label>Category <span>*</span>
                <input name="category" value={formData.category} onChange={handleChange} list="product-categories" placeholder="Choose or enter a category" required />
                <datalist id="product-categories"><option value="Electronics" /><option value="Collectibles" /><option value="Fashion" /><option value="Home" /><option value="Art" /></datalist>
              </label>
              <label>Condition <span>*</span>
                <select name="condition" value={formData.condition} onChange={handleChange} required>
                  <option value="new">New</option><option value="like-new">Like new</option><option value="good">Good</option><option value="fair">Fair</option>
                </select>
              </label>
              <label className="field-wide">Description
                <textarea name="description" value={formData.description} onChange={handleChange} rows="4" maxLength="2000" placeholder="Share the details bidders will want to know." />
              </label>
              <label className="field-wide">Image URL
                <input name="imageUrl" type="url" value={formData.imageUrl} onChange={handleChange} placeholder="https://images.unsplash.com/photo-..." />
              </label>
              <div className="listing-image-preview field-wide">
                <img
                  src={formData.imageUrl.trim()
                    ? getProductImageUrl({ images: [formData.imageUrl.trim()], category: formData.category })
                    : getCategoryImageUrl(formData.category)}
                  alt={formData.title ? `Preview of ${formData.title}` : "Listing image preview"}
                  onError={(event) => {
                    const fallback = getCategoryImageUrl(formData.category);
                    if (event.currentTarget.src === fallback) {
                      event.currentTarget.style.display = "none";
                    } else {
                      event.currentTarget.src = fallback;
                    }
                  }}
                />
                <div>
                  <strong>Listing photo preview</strong>
                  <span>Paste a public image URL to preview it. Category imagery is used until then.</span>
                </div>
              </div>
              <label>Available quantity <span>*</span>
                <input name="quantity" type="number" min="1" step="1" value={formData.quantity} onChange={handleChange} required />
              </label>
              <label>Opening price (₹) <span>*</span>
                <input name="startingBid" type="number" min="0.01" step="0.01" value={formData.startingBid} onChange={handleChange} placeholder="0.00" required />
              </label>
            </div>

            <div className="listing-divider" />
            <div className="listing-form-heading">
              <p className="seller-eyebrow">AUCTION SETTINGS</p>
              <h2>Choose how bidding works</h2>
            </div>
            <label className="field-wide">Auction format
              <select name="auctionType" value={formData.auctionType} onChange={handleChange}>
                <option value="traditional">Traditional — highest bid wins</option>
                <option value="reverse">Reverse — lowest bid wins</option>
                <option value="sealed">Sealed — private offers</option>
              </select>
            </label>
            <p className="auction-guidance">{auctionGuidance[formData.auctionType]}</p>

            <div className="listing-field-grid">
              <label>Reserve price (₹)
                <input name="reservePrice" type="number" min="0" step="0.01" value={formData.reservePrice} onChange={handleChange} placeholder="Optional" />
              </label>
              <label>Bid increment (₹) <span>*</span>
                <input name="bidIncrement" type="number" min="0.01" step="0.01" value={formData.bidIncrement} onChange={handleChange} required />
              </label>
              <label>Start date & time <span>*</span>
                <input name="startTime" type="datetime-local" value={formData.startTime} onChange={handleChange} required />
              </label>
              <label>End date & time <span>*</span>
                <input name="endTime" type="datetime-local" value={formData.endTime} onChange={handleChange} required />
              </label>
              <label>Buy now price (₹)
                <input name="buyNowPrice" type="number" min="0" step="0.01" value={formData.buyNowPrice} onChange={handleChange} placeholder="Optional" />
              </label>
            </div>

            <div className="listing-options">
              <label><input type="checkbox" name="autoExtend" checked={formData.autoExtend} onChange={handleChange} /><span><strong>Prevent last-second sniping</strong><small>Extend the auction when bids arrive near closing time.</small></span></label>
              <label><input type="checkbox" name="featured" checked={formData.featured} onChange={handleChange} /><span><strong>Feature this item</strong><small>Highlight this auction in discovery areas.</small></span></label>
            </div>
            {message && <p className="listing-message" role="alert">{message}</p>}
            <div className="listing-submit-row">
              <Link to="/seller-dashboard">Cancel</Link>
              <button type="submit" disabled={submitting}>{submitting ? "Publishing…" : "Publish listing"}</button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
};

export default AddListing;
