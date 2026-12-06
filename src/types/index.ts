export interface User {
  id: number;
  email: string;
  displayName: string;
  role: string;
  demo: boolean;
}
export interface ProductOfferData {amount:number;currency:string;deposit:number;priceScope:string;sourceId:string;sourceUrl:string;observedAt:string;validUntil:string;retailer:string;synthetic:boolean;comparisonEligible:boolean;conditions?:string}
export interface Product {
  currentOffer?: ProductOfferData | null;
  purchasable?:boolean;
  brandId?:number;
  id: number;
  name: string;
  brand: string;
  categoryId: string;
  packageKnown?: boolean;
  packageAmount: number;
  packageUnit: string;
  multipack: number;
  dietaryTags: string;
  barcode?: string;
}
export interface ListItem {
  substitutionAllowed?: boolean | null;
  explicitChoice?: boolean;
  id?: number;
  rawText: string;
  intent: string;
  categoryId?: string;
  quantity: number;
  unit: string;
  brandHint: string | null;
  packageSizeHint?: string | null;
  dietaryConstraints: string;
  confirmed: boolean;
  productId: number | null;
  product?: Product;
  alternatives: Product[];
  explanation?: string;
  matchType?: string;
  matchingProvider?: string;
  matchingContext?: string;
  confidence?: number;
}
export interface ShoppingList {
  id: number;
  title: string;
  version: number;
  status: string;
  items: ListItem[];
  extraction?: { warning: string };
}
export interface Store {
  id: number;
  name: string;
  chain: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  synthetic: boolean;
}
export type Coverage =
  | "ESTIMATED_COMPLETE"
  | "FULL_MATCH"
  | "PARTIAL_OR_UNKNOWN"
  | "CONFIRMED_MISSING";
export interface BasketLine {
  planningEstimate?: boolean;
  assortmentUnconfirmed?: boolean;
  depositUnconfirmed?: boolean;
  referenceOfferKeys?: string[];
  chainPriceFactor?: number | null;
  preferredProduct?: Product | null;
  matchType?: string;
  compatibilityScore?: number;
  priceConfidence?: number;
  priceLow?: number;
  priceHigh?: number;
  estimateMethod?: string;
  evidenceIds?: number[];
  accepted?: boolean;
  storeAlternatives?: {product: Product; productId:number;lineTotal:number;priceStatus:string;explanation:string}[];
  itemId: number;
  intent: string;
  rawText: string;
  quantity: number;
  unit: string;
  product: Product | null;
  alternatives: Product[];
  packages: number;
  variableWeight?: boolean;
  unitPrice: number | null;
  lineTotal: number | null;
  deposit: number;
  priceStatus: string;
  availability: string;
  source?: string;
  sourceUrl?: string;
  observedAt?: string;
  validUntil?: string;
  synthetic?: boolean;
  explanation: string;
  matchConfidence: number;
}
export interface Basket {
  planningEstimateItems?: number;
  assortmentUnconfirmedItems?: number;
  depositUnconfirmed?: boolean;
  complete?: boolean;
  exactMatches?: number;
  substituteMatches?: number;
  estimatedPriceItems?: number;
  verifiedPriceItems?: number;
  missingItems?: number;
  verifiedSubtotal?: number;
  estimatedSubtotal?: number;
  priceLow?: number | null;
  priceHigh?: number | null;
  compatibilityScore?: number;
  reliabilityScore?: number;
  rankingMode?: string;
  store: Store;
  lines: BasketLine[];
  coverage: Coverage;
  total: number | null;
  knownSubtotal: number;
  confirmedSubtotal: number;
  depositTotal: number;
  matchedItems: number;
  unmatchedItems: number;
  pricedItems: number;
  uncertainItems: number;
  preferenceMatches: number;
  itemCount: number;
  coveragePercent: number;
  stockCertainty: string;
  priceFreshness: string;
  savings: number | null;
}
export interface Comparison {
  rankingMode?: string;
  recommendedStoreId?: number;
  bestVerifiedPriceStoreId?: number;
  quoteWarnings?: string[];
  id: number;
  shoppingList: ShoppingList;
  baskets: Basket[];
  bestTotal: number | null;
  savings: number | null;
  baselineStore: Store | null;
  latitude: number;
  longitude: number;
  radiusKm: number;
}
export interface SessionItem {
  id: number;
  intent: string;
  productId: number;
  productName: string;
  quantity: number;
  unit: string;
  purchased: boolean;
}
export interface ShoppingSession {
  estimatedTotal?: number | null;
  id: number;
  storeId: number;
  storeName: string;
  status: string;
  items: SessionItem[];
}
export interface ReceiptItem {
  id?: number;
  rawDescription: string;
  normalizedDescription?: string;
  productId: number | null;
  productName?: string;
  quantity: number;
  unitPrice: number | null;
  lineTotal: number;
  barcode: string | null;
  sessionItemId: number | null;
  matchStatus: string;
}
export interface Receipt {
  confirmationMode?: "MANUAL" | "AUTOMATIC";
  id: number;
  version: number;
  sessionId: number | null;
  storeId: number | null;
  storeName: string;
  purchasedAt: string;
  total: number;
  status: string;
  mocked: boolean;
  provider: string;
  warning: string;
  fileId: number | null;
  duplicate?: boolean;
  items: ReceiptItem[];
  notPurchased: SessionItem[];
}
export interface Preference {
  id: number;
  productId: number;
  productName: string;
  categoryId: string;
  brand: string;
  source: string;
  score: number;
  confidence: number;
  observationCount: number;
  evidenceReceiptIds: number[];
  packageAmount: number;
  packageUnit: string;
}
export interface Twin {
  preferences: Preference[];
  summary: {
    receiptCount: number;
    averageSpending: number;
    totalSpending: number;
  };
  twin: { version: number; updatedAt: string };
  rejections: { id: number; productId: number; productName: string }[];
  confidenceNote: string;
}
export interface Settings {
  displayName: string;
  language: string;
  dietaryConstraints: string;
  location: { latitude: number; longitude: number; label: string };
}
export interface Source {
  id: string;
  name: string;
  enabled: boolean;
  mocked: boolean;
  scope: string;
  capabilities?: string[];
  sourceUrl: string;
  license: string;
  blocker: string | null;
  lastSuccess: string | null;
  lastFailure: string | null;
  lastError: string | null;
  importedCount: number | null;
}
