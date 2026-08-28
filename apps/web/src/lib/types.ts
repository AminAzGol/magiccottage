export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  collectionLine: string;
  subtitle: string;
  description: string;
  catalogNo: string;
  origin: string;
  property: string;
  weightGram: number;
  priceToman: number;
  compareAtToman: number | null;
  stock: number;
  isFeatured: boolean;
  category: { id: string; slug: string; name: string };
  images: { id: string; url: string; alt: string; sortOrder: number }[];
  tags: { id: string; slug: string; name: string }[];
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
  _count?: { products: number };
};

export type Tag = { id: string; slug: string; name: string };

export type ShippingMethod = {
  id: string;
  name: string;
  priceToman: number;
  estimatedDays: number;
};

export type Order = {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  province: string;
  city: string;
  addressLine: string;
  postalCode: string;
  notes: string | null;
  shippingName: string;
  subtotalToman: number;
  shippingToman: number;
  totalToman: number;
  status: string;
  createdAt: string;
  items: {
    id: string;
    productName: string;
    unitPriceToman: number;
    quantity: number;
  }[];
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};
