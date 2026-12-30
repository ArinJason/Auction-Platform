import { getAssetUrl } from "./api";

const unsplashImage = (photo) =>
  `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=1200&q=85`;

export const AUCTION_HERO_IMAGE_URL = unsplashImage(
  "photo-1505693416388-ac5ce068fe85"
);

const categoryImages = {
  collectibles: unsplashImage("photo-1516035069371-29a1b244cc32"),
  electronics: unsplashImage("photo-1505740420928-5e560c06d30e"),
  fashion: unsplashImage("photo-1523275335684-37898b6baf30"),
  home: unsplashImage("photo-1507473885765-e6ed057f782c"),
  art: unsplashImage("photo-1579783902614-a3fb3927b6a5"),
};

export const getCategoryImageUrl = (category) =>
  categoryImages[String(category || "").trim().toLowerCase()] ||
  AUCTION_HERO_IMAGE_URL;

export const getProductImageUrl = (product) => {
  const image = Array.isArray(product?.images)
    ? product.images.find((item) => typeof item === "string" && item.trim())
    : null;

  return image
    ? getAssetUrl(image.trim())
    : getCategoryImageUrl(product?.category);
};
