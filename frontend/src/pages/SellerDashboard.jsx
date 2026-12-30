import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import { getProductImageUrl } from "../productImages";
import "./SellerDashboard.css";
import ProfileGreeting from "../ProfileGreeting";
import LogoutButton from "../LogoutButton";

const SellerDashboard = () => {
  const [listings, setListings] = useState([]);
  const [listingsLoaded, setListingsLoaded] = useState(false);
  const [activeAuctions, setActiveAuctions] = useState([]);
  const [earnings, setEarnings] = useState({ monthly: null, total: null });
  const [messages, setMessages] = useState([]);
  const [auctionActionError, setAuctionActionError] = useState("");
  const [pendingAuctionAction, setPendingAuctionAction] = useState(null);
  const [inventoryError, setInventoryError] = useState("");
  const [inventoryNotice, setInventoryNotice] = useState("");
  const currentUser = JSON.parse(localStorage.getItem("user") || "null");

  const [editingProduct, setEditingProduct] = useState(null);
  const [savingProduct, setSavingProduct] = useState(false);
  const [editForm, setEditForm] = useState({
    title: "", description: "", category: "", condition: "", quantity: 1, basePrice: "", imageUrl: ""
  });
  const navigate = useNavigate();
  const currentRole = currentUser?.role;

  useEffect(() => {
    if (!currentRole) {
      navigate("/login");
      return;
    }

    if (currentRole !== "seller") {
      navigate(currentRole === "buyer" ? "/dashboard" : "/login");
      return;
    }
  }, [currentRole, navigate]);

  // Load seller data
  useEffect(() => {
    if (currentRole !== "seller") return;

    API.get("/auctions/seller")
      .then(async (res) => {
        setActiveAuctions(res.data);
        const productsResponse = await API.get("/products/seller");
        setListings(productsResponse.data);
        setListingsLoaded(true);
      })
      .catch(console.error);
    API.get("/sales/earnings").then(res => setEarnings(res.data)).catch(console.error);
    API.get("/messages/seller").then(res => setMessages(res.data)).catch(console.error);

    const auctionRefresh = setInterval(() => {
      API.get("/auctions/seller")
        .then(async (auctionsRes) => {
          setActiveAuctions(auctionsRes.data);
          const productsRes = await API.get("/products/seller");
          setListings(productsRes.data);
          setListingsLoaded(true);
        })
        .catch(console.error);
    }, 10000);

    return () => clearInterval(auctionRefresh);
  }, [currentRole]);

  const handleEdit = (item) => {
    setEditingProduct(item._id);
    setInventoryError("");
    setInventoryNotice("");
    setEditForm({
      title: item.title || "",
      description: item.description || "",
      category: item.category || "",
      condition: item.condition || "",
      quantity: item.quantity ?? 1,
      basePrice: item.basePrice ?? "",
      imageUrl: item.images?.[0] || "",
    });
  };

  const handleSave = async () => {
    if (!editForm.title.trim() || Number(editForm.quantity) < 0 || Number(editForm.basePrice) < 0) {
      setInventoryError("Add a product name and enter valid stock and price values.");
      return;
    }

    try {
      setSavingProduct(true);
      setInventoryError("");
      await API.put(`/products/${editingProduct}`, {
        ...editForm,
        title: editForm.title.trim(),
        quantity: Number(editForm.quantity),
        basePrice: Number(editForm.basePrice),
        images: editForm.imageUrl.trim() ? [editForm.imageUrl.trim()] : [],
      });

      const [productsRes, auctionsRes] = await Promise.all([
        API.get("/products/seller"),
        API.get("/auctions/seller")
      ]);

      setListings(productsRes.data);
      setListingsLoaded(true);
      setActiveAuctions(auctionsRes.data);
      setEditingProduct(null);
      setInventoryNotice("Listing updated. Your inventory is up to date.");
    } catch (err) {
      setInventoryError(err.response?.data?.message || "Unable to update this listing. Please try again.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete “${item.title}” from your inventory? This cannot be undone.`)) return;
    setInventoryError("");
    setInventoryNotice("");
    try {
      await API.delete(`/products/${item._id}`);
      const [productsResponse, auctionsResponse] = await Promise.all([
        API.get("/products/seller"),
        API.get("/auctions/seller"),
      ]);
      setListings(productsResponse.data);
      setActiveAuctions(auctionsResponse.data);
      setInventoryNotice("Listing removed from your inventory.");
    } catch (err) {
      setInventoryError(err.response?.data?.message || "Unable to delete this listing. Please try again.");
    }
  };

  const getListingStatus = (product) => {
    const productAuction = activeAuctions.find((auction) => {
      const auctionProductId = auction.productId?._id || auction.productId;
      return auctionProductId?.toString() === product._id?.toString();
    });
    return productAuction?.status || "NA";
  };

  const displayValue = (value) => value == null || value === "" ? "—" : value;
  const displayCurrency = (value) => value == null || value === "" ? "—" : `₹${Number(value).toLocaleString("en-IN")}`;
  const soldAuctions = activeAuctions.filter((auction) =>
    auction.status === "closed" && auction.winningBid
  ).length;
  const closedAuctions = activeAuctions.filter((auction) => auction.status === "closed").length;
  const totalBids = activeAuctions.reduce((sum, auction) => sum + Number(auction.bidCount || 0), 0);
  const sellThroughRate = closedAuctions ? Math.round((soldAuctions / closedAuctions) * 100) : 0;

  const handleListingAuctionAction = async (productId, action) => {
    setPendingAuctionAction(productId);
    setAuctionActionError("");
    try {
      const auctionsResponse = await API.get("/auctions/seller");
      setActiveAuctions(auctionsResponse.data);
      const auction = auctionsResponse.data.find((item) => {
        const auctionProductId = item.productId?._id || item.productId;
        return auctionProductId?.toString() === productId && item.status === "active";
      });

      if (!auction) {
        const previousAuction = auctionsResponse.data.find((item) => {
          const auctionProductId = item.productId?._id || item.productId;
          return auctionProductId?.toString() === productId;
        });
        if (previousAuction?.status === "closed" && previousAuction.winningBid) {
          setAuctionActionError("This auction has already ended. The listing is sold to the highest bidder.");
        } else {
          setAuctionActionError("This listing has no active auction to end or cancel.");
        }
        setPendingAuctionAction(null);
        return;
      }

      await handleAuctionAction(auction._id, action);
    } catch (err) {
      console.error("Error finding listing auction:", err);
      setAuctionActionError(
        err.response?.data?.message || "Unable to load this listing's auction. Please try again."
      );
      setPendingAuctionAction(null);
    }
  };

  const handleAuctionAction = async (auctionId, action) => {
    setPendingAuctionAction(auctionId);
    setAuctionActionError("");
    try {
      await API.put(`/auctions/${auctionId}/${action}`);
      const [auctionsResponse, productsResponse] = await Promise.all([
        API.get("/auctions/seller"),
        API.get("/products/seller")
      ]);
      setActiveAuctions(auctionsResponse.data);
      setListings(productsResponse.data);
      setListingsLoaded(true);
    } catch (err) {
      const actionLabel = action === "close" ? "end" : action;
      console.error(`Error ${actionLabel}ing auction:`, err);
      setAuctionActionError(err.response?.data?.message || `Unable to ${actionLabel} this auction. Please try again.`);
    } finally {
      setPendingAuctionAction(null);
    }
  };

  return (
    <div className="seller-dashboard">
      {/* Header */}
      <header className="header">
        <Link className="seller-brand" to="/">AuctionX <span>SELLER STUDIO</span></Link>
        <ProfileGreeting user={currentUser} />
        <nav>
          <ul>
            <li><a href="#inventory">Inventory</a></li>
            <li><a href="#active-auctions">Auctions</a></li>
            <li><a href="#earnings">Sales</a></li>
          </ul>
        </nav>
        <LogoutButton />
      </header>

      {/* Summary */}
      <section className="summary">
        <div className="seller-welcome">
          <div>
            <p className="seller-eyebrow">YOUR SELLER STUDIO</p>
            <h1>Make room for the next great find.</h1>
            <p>Manage your inventory, follow live bidding and keep every listing in one place.</p>
          </div>
          <button className="add-listing-btn" onClick={() => navigate("/add-listing")}>＋ Add a listing</button>
        </div>
        <div className="seller-metrics">
          <div className="summary-box"><span>Live auctions</span><strong>{listingsLoaded
            ? activeAuctions.filter((auction) => auction.status === "active").length
            : "—"}</strong><small>running now</small></div>
          <div className="summary-box"><span>Inventory</span><strong>{listingsLoaded ? listings.length : "—"}</strong><small>products listed</small></div>
          <div className="summary-box"><span>Items sold</span><strong>{listingsLoaded ? soldAuctions : "—"}</strong><small>completed successfully</small></div>
          <div className="summary-box"><span>Total earnings</span><strong>{displayCurrency(earnings.total)}</strong><small>from completed sales</small></div>
        </div>
      </section>

      {/* Add New Listing Button */}
      <section className="actions">
        {inventoryNotice && <p className="inventory-notice" role="status">{inventoryNotice}</p>}
        {inventoryError && <p className="inventory-error" role="alert">{inventoryError}</p>}
      </section>

      {/* Listings */}
      <section className="listings" id="inventory">
        <div className="section-title-row">
          <div><p className="seller-eyebrow">PRODUCTS & STOCK</p><h2>Inventory</h2><p>Keep product details and available quantity current.</p></div>
          <span className="inventory-count">{listings.length} {listings.length === 1 ? "item" : "items"}</span>
        </div>
        {auctionActionError && <p role="alert">{auctionActionError}</p>}
        {listings.length === 0 ? (
          <div className="inventory-empty">
            <span aria-hidden="true">＋</span><h3>Your inventory starts here</h3>
            <p>Add your first product to bring it to the auction floor.</p>
            <button type="button" onClick={() => navigate("/add-listing")}>Create your first listing</button>
          </div>
        ) : (
          <div className="inventory-table-wrap"><table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>In stock</th>
                <th>Base price</th>
                <th>Auction</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((item) => {
                const imageUrl = getProductImageUrl(item);
                return (
                  <tr key={item._id}>
                    <td><div className="inventory-product"><img src={imageUrl} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} /><div><strong>{displayValue(item.title)}</strong><small>{displayValue(item.condition)}</small></div></div></td>
                    <td>{displayValue(item.category)}</td>
                    <td><span className={`stock-pill ${Number(item.quantity) <= 0 ? "out-of-stock" : ""}`}>{item.quantity ?? 0} {Number(item.quantity) === 1 ? "unit" : "units"}</span></td>
                    <td>{displayCurrency(item.basePrice)}</td>
                    <td><span className={`listing-status ${getListingStatus(item)}`}>{getListingStatus(item) === "NA" ? "Not listed" : getListingStatus(item)}</span></td>
                    <td className="inventory-actions">
                      <button type="button" className="text-action" onClick={() => handleEdit(item)}>Edit</button>
                      <button type="button" className="text-action danger-action" onClick={() => handleDelete(item)}>Delete</button>
                      {getListingStatus(item) === "active" && <button type="button" className="text-action" disabled={pendingAuctionAction !== null} onClick={() => handleListingAuctionAction(item._id, "close")}>End auction</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </section>

      {/* Edit Form */}
      {editingProduct && (
        <section className="edit-form" aria-labelledby="edit-product-title">
          <p className="seller-eyebrow">INVENTORY EDITOR</p>
          <h2 id="edit-product-title">Edit product</h2>
          <div className="edit-grid">
            <label>Product name<input type="text" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} required /></label>
            <label>Category<input type="text" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} /></label>
            <label>Condition<input type="text" value={editForm.condition} onChange={(e) => setEditForm({ ...editForm, condition: e.target.value })} /></label>
            <label>Available quantity<input type="number" min="0" step="1" value={editForm.quantity} onChange={(e) => setEditForm({ ...editForm, quantity: e.target.value })} required /></label>
            <label>Base price (₹)<input type="number" min="0" step="0.01" value={editForm.basePrice} onChange={(e) => setEditForm({ ...editForm, basePrice: e.target.value })} required /></label>
            <label>Image URL<input type="url" value={editForm.imageUrl} onChange={(e) => setEditForm({ ...editForm, imageUrl: e.target.value })} /></label>
            <label className="edit-description">Description<textarea rows="4" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} /></label>
          </div>
          <div className="edit-actions">
            <button type="button" onClick={handleSave} disabled={savingProduct}>{savingProduct ? "Saving…" : "Save changes"}</button>
            <button type="button" className="secondary-action" onClick={() => setEditingProduct(null)}>Cancel</button>
          </div>
        </section>
      )}

      {/* Active Auctions */}
      <section className="auctions" id="active-auctions">
        <div className="section-title-row"><div><p className="seller-eyebrow">ON THE FLOOR NOW</p><h2>Live auctions</h2></div></div>
  {activeAuctions.filter(a => a.status === "active").length === 0 ? (
    <p>No active auctions</p>
  ) : (
    activeAuctions
      .filter(a => a.status === "active")
      .map(a => (
        <div className="auction-card" key={a._id}>
          <h3>{displayValue(a.productId?.title)}</h3>
         
          <p>Status: {displayValue(a.status)}</p>

          <p>{a.auctionType === "sealed" && a.status !== "closed"
            ? `Private offers: ${a.bidCount || 0}`
            : `${a.auctionType === "reverse" ? "Lowest offer" : "Highest bid"}: ${a.highestBid > 0 ? displayCurrency(a.highestBid) : "No bids yet"}`}</p>

          <p>
            Ends: {a.endTime ? new Date(a.endTime).toLocaleString() : "NA"}
          </p>

          <button
            type="button"
            disabled={pendingAuctionAction === a._id}
            onClick={() => handleAuctionAction(a._id, "close")}
          >
            End
          </button>
          <button
            type="button"
            disabled={pendingAuctionAction === a._id}
            onClick={() => handleAuctionAction(a._id, "cancel")}
          >
            Cancel
          </button>
        </div>
      ))
  )}
</section>
      

      {/* Performance Stats */}
      <section className="stats">
        <h2>Performance</h2>
        <div className="stat-box"><strong>{totalBids}</strong><span>Bids received</span></div>
        <div className="stat-box"><strong>{soldAuctions}</strong><span>Auctions sold</span></div>
        <div className="stat-box"><strong>{sellThroughRate}%</strong><span>Sell-through rate</span></div>
      </section>
      {/* Earnings Overview */}
      <section className="earnings" id="earnings">
        <h2>Earnings Overview</h2>
        <p>Completed sales this month: {displayCurrency(earnings.monthly)}</p>
        <p>Total completed sales: {displayCurrency(earnings.total)}</p>
      </section>

      {/* Messages */}
      <section className="messages">
        <h2>Messages</h2>
        {messages.length === 0 ? <p>No buyer messages yet.</p> : messages.slice(0, 3).map(m => (
          <div className="message" key={m._id}>
            <strong>{displayValue(m.sender)}</strong>: {displayValue(m.text)}
          </div>
        ))}
        <button>View All Messages</button>
      </section>

        {/* Footer */}
        <footer>
          <ul>
            <li>About</li>
            <li>FAQ</li>
            <li>Contact</li>
            <li>Terms</li>
          </ul>
          <p>© 2026 AuctionX. All rights reserved.</p>
        </footer>
      </div>
    );
  };

  export default SellerDashboard;
