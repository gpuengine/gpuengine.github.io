const LARGE_SAMPLE_ORDER_COUNT = 1000;
const LARGE_SAMPLE_SEED = 20261213;
const FIRST_ORDER_NUMBER = 100001;
const CUSTOMER_COUNT = 400;
const SKU_COUNT = 400;
const LINE_ITEMS_PER_ORDER = Object.freeze({ MIN: 2, MAX: 9 });
const SHIPPING_EVENTS_PER_ORDER = Object.freeze({ MIN: 2, MAX: 6 });
const STATUS_CHANGES_PER_ORDER = Object.freeze({ MIN: 2, MAX: 5 });
const UNIT_PRICE_EUROS = Object.freeze({ MIN: 4, MAX: 220 });
const MAX_QUANTITY = 6;
const TAX_RATE = 0.23;
const FREE_SHIPPING_FROM_EUROS = 60;
const SHIPPING_COST_EUROS = 4.9;
const DAYS_IN_YEAR_SPAN = 300;
const MILLISECONDS_PER_DAY = 86_400_000;
const EXPORT_START_TIME = Date.UTC(2026, 0, 1);
const CENTS_PER_EURO = 100;
const PRNG_MULTIPLIER = 0x6d2b79f5;
const UINT32_RANGE = 4294967296;

const CITIES = [
  { city: "Lisbon", country: "PT", postcodePrefix: "1100", coordinates: [38.7071, -9.1355] },
  { city: "Porto", country: "PT", postcodePrefix: "4000", coordinates: [41.1579, -8.6291] },
  { city: "Madrid", country: "ES", postcodePrefix: "28013", coordinates: [40.4168, -3.7038] },
  { city: "Valencia", country: "ES", postcodePrefix: "46001", coordinates: [39.4699, -0.3763] },
  { city: "Lyon", country: "FR", postcodePrefix: "69001", coordinates: [45.764, 4.8357] },
  { city: "Berlin", country: "DE", postcodePrefix: "10115", coordinates: [52.52, 13.405] },
  { city: "Milan", country: "IT", postcodePrefix: "20121", coordinates: [45.4642, 9.19] },
  { city: "Dublin", country: "IE", postcodePrefix: "D02", coordinates: [53.3498, -6.2603] }
];
const STREET_NAMES = ["Harbour Road", "Rua Augusta", "Calle Mayor", "Rue de la République", "Linienstraße", "Via Torino", "Grafton Street", "Avenida da Liberdade"];
const FIRST_NAMES = ["Inês", "Tom", "Ada", "Lucas", "Sofia", "Mateo", "Chloé", "Jonas", "Giulia", "Aoife", "Rui", "Elena"];
const LAST_NAMES = ["Duarte", "Reyes", "Okafor", "Martin", "Rossi", "Müller", "Byrne", "Silva", "García", "Moreau", "Costa", "Weber"];
const PRODUCT_WORDS = ["Linen", "Walnut", "Copper", "Ceramic", "Wool", "Bamboo", "Marble", "Cotton", "Oak", "Glass"];
const PRODUCT_NOUNS = ["Lamp", "Notebook", "Mug", "Blanket", "Backpack", "Vase", "Kettle", "Scarf", "Chair", "Planter"];
const CATEGORIES = ["home", "kitchen", "stationery", "travel", "garden", "textiles"];
const COLORS = ["sand", "forest", "navy", "terracotta", "charcoal", "ivory"];
const SIZES = ["S", "M", "L", "XL", "one-size"];
const ORDER_STATUSES = ["pending", "paid", "packed", "shipped", "delivered", "returned", "cancelled"];
const CHANNELS = ["web", "ios", "android", "marketplace", "phone"];
const PRIORITIES = ["standard", "express", "same-day"];
const CARRIERS = ["CTT", "DHL", "UPS", "GLS", "DPD"];
const SHIPPING_EVENTS = ["label created", "picked up", "in transit", "arrived at hub", "out for delivery", "delivered"];
const PAYMENT_METHODS = ["card", "paypal", "mbway", "bank-transfer", "gift-card"];
const LANGUAGES = ["pt", "es", "fr", "de", "it", "en"];
const TIERS = ["bronze", "silver", "gold", "platinum"];
const DEVICES = ["desktop", "mobile", "tablet"];
const CAMPAIGNS = ["spring-sale", "newsletter-42", "black-friday", "none", "influencer-ana", "retargeting"];
const ORDER_FLAGS = ["fragile", "gift-wrap", "address-verified", "manual-review", "loyalty-points", "split-shipment"];
const NOTES = [null, "Leave with the neighbour", "Ring twice", "Call before delivery", "Gift, no invoice in the box", null, null];
const ACTORS = ["system", "warehouse", "support", "customer"];

export const SAMPLE_KIND = Object.freeze({ SMALL: "small", LARGE: "large" });

export const SMALL_SAMPLE_DOCUMENT = {
  store: "Northwind Books",
  isOpen: true,
  rating: 4.7,
  manager: null,
  address: { street: "12 Harbour Road", city: "Lisbon", postcode: "1100-148", coordinates: [38.7071, -9.1355] },
  tags: ["fiction", "travel", "children", "café"],
  books: [
    { id: 1, title: "The Long Coast", author: "Inês Duarte", price: 18.5, inStock: true, formats: ["hardback", "ebook"] },
    { id: 2, title: "Maps of Small Islands", author: "Tom Reyes", price: 24, inStock: false, formats: ["paperback"] },
    { id: 3, title: "Night Trains", author: "Ada Okafor", price: 12.99, inStock: true, formats: [] }
  ],
  openingHours: { monday: "09:00-19:00", saturday: "10:00-14:00", sunday: null }
};

export function createSampleText(sampleKind) {
  const sample = sampleKind === SAMPLE_KIND.LARGE ? createLargeSampleDocument() : SMALL_SAMPLE_DOCUMENT;
  return JSON.stringify(sample, null, 2);
}

function createLargeSampleDocument() {
  const random = createSeededRandom(LARGE_SAMPLE_SEED);
  const customers = Array.from({ length: CUSTOMER_COUNT }, (_, customerNumber) => createCustomer(random, customerNumber));
  const products = Array.from({ length: SKU_COUNT }, (_, productNumber) => createProduct(random, productNumber));
  const orders = Array.from({ length: LARGE_SAMPLE_ORDER_COUNT }, (_, orderNumber) => createOrder(random, { orderNumber, customers, products }));
  return {
    exportedAt: "2026-12-13T09:00:00Z",
    source: "Sample order export generated in your browser",
    currency: "EUR",
    summary: {
      orderCount: orders.length,
      customerCount: customers.length,
      revenue: roundToCents(orders.reduce((sum, order) => sum + order.totals.grandTotal, 0))
    },
    orders
  };
}

function createCustomer(random, customerNumber) {
  const firstName = pick(random, FIRST_NAMES);
  const lastName = pick(random, LAST_NAMES);
  return {
    customerId: `CUS-${String(customerNumber + 1).padStart(5, "0")}`,
    name: `${firstName} ${lastName}`,
    email: `${firstName}.${lastName}${customerNumber}@example.com`.toLowerCase(),
    phone: `+351 9${randomInteger(random, 10_000_000, 99_999_999)}`,
    tier: pick(random, TIERS),
    isSubscribed: random() < 0.6,
    address: createAddress(random),
    preferences: { language: pick(random, LANGUAGES), newsletter: random() < 0.5, contactTimes: pickSeveral(random, ["morning", "afternoon", "evening"], 2) }
  };
}

function createProduct(random, productNumber) {
  return {
    sku: `SKU-${String(productNumber + 1).padStart(4, "0")}`,
    productName: `${pick(random, PRODUCT_WORDS)} ${pick(random, PRODUCT_NOUNS)}`,
    category: pick(random, CATEGORIES),
    unitPrice: roundToCents(UNIT_PRICE_EUROS.MIN + random() * (UNIT_PRICE_EUROS.MAX - UNIT_PRICE_EUROS.MIN))
  };
}

function createOrder(random, { orderNumber, customers, products }) {
  const placedTime = EXPORT_START_TIME + randomInteger(random, 0, DAYS_IN_YEAR_SPAN) * MILLISECONDS_PER_DAY;
  const lineItems = pickSeveral(random, products, randomInteger(random, LINE_ITEMS_PER_ORDER.MIN, LINE_ITEMS_PER_ORDER.MAX))
    .map((product) => createLineItem(random, product));
  const totals = calculateTotals(lineItems);
  const status = pick(random, ORDER_STATUSES);
  const customer = pick(random, customers);
  return {
    orderId: `ORD-${FIRST_ORDER_NUMBER + orderNumber}`,
    status,
    placedOn: formatDate(placedTime),
    channel: pick(random, CHANNELS),
    priority: pick(random, PRIORITIES),
    isGift: random() < 0.15,
    notes: pick(random, NOTES),
    customer,
    shipping: createShipping(random, { placedTime, address: random() < 0.8 ? customer.address : createAddress(random) }),
    payment: createPayment(random, { amount: totals.grandTotal, isPaid: status !== "pending" && status !== "cancelled" }),
    lineItems,
    totals,
    statusHistory: createStatusHistory(random, placedTime),
    metadata: {
      campaign: pick(random, CAMPAIGNS),
      device: pick(random, DEVICES),
      ipCountry: pick(random, CITIES).country,
      flags: pickSeveral(random, ORDER_FLAGS, randomInteger(random, 0, 3))
    }
  };
}

function createLineItem(random, product) {
  const quantity = randomInteger(random, 1, MAX_QUANTITY);
  const discountPercent = pick(random, [0, 0, 0, 5, 10, 15, 20]);
  return {
    ...product,
    quantity,
    discountPercent,
    lineTotal: roundToCents(product.unitPrice * quantity * (1 - discountPercent / 100)),
    attributes: { color: pick(random, COLORS), size: pick(random, SIZES), isPersonalised: random() < 0.1 },
    tags: pickSeveral(random, ["bestseller", "new", "eco", "limited", "bundle"], randomInteger(random, 0, 2))
  };
}

function calculateTotals(lineItems) {
  const subtotal = roundToCents(lineItems.reduce((sum, item) => sum + item.lineTotal, 0));
  const shipping = subtotal >= FREE_SHIPPING_FROM_EUROS ? 0 : SHIPPING_COST_EUROS;
  const tax = roundToCents(subtotal * TAX_RATE);
  return { itemCount: lineItems.length, subtotal, tax, shipping, grandTotal: roundToCents(subtotal + tax + shipping) };
}

function createShipping(random, { placedTime, address }) {
  const eventCount = randomInteger(random, SHIPPING_EVENTS_PER_ORDER.MIN, SHIPPING_EVENTS_PER_ORDER.MAX);
  return {
    carrier: pick(random, CARRIERS),
    trackingNumber: `TRK${randomInteger(random, 100_000_000, 999_999_999)}`,
    estimatedDelivery: formatDate(placedTime + randomInteger(random, 1, 7) * MILLISECONDS_PER_DAY),
    address,
    events: SHIPPING_EVENTS.slice(0, eventCount).map((description, step) => ({
      at: formatDate(placedTime + step * MILLISECONDS_PER_DAY),
      description,
      location: pick(random, CITIES).city
    }))
  };
}

function createPayment(random, { amount, isPaid }) {
  const method = pick(random, PAYMENT_METHODS);
  return {
    method,
    cardLast4: method === "card" ? String(randomInteger(random, 1000, 9999)) : null,
    amount,
    isPaid,
    attempts: randomInteger(random, 1, 3)
  };
}

function createStatusHistory(random, placedTime) {
  const changeCount = randomInteger(random, STATUS_CHANGES_PER_ORDER.MIN, STATUS_CHANGES_PER_ORDER.MAX);
  return ORDER_STATUSES.slice(0, changeCount).map((status, step) => ({
    status,
    on: formatDate(placedTime + step * MILLISECONDS_PER_DAY),
    by: pick(random, ACTORS)
  }));
}

function createAddress(random) {
  const place = pick(random, CITIES);
  return {
    street: `${randomInteger(random, 1, 240)} ${pick(random, STREET_NAMES)}`,
    city: place.city,
    postcode: `${place.postcodePrefix}-${randomInteger(random, 100, 999)}`,
    country: place.country,
    coordinates: place.coordinates
  };
}

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + PRNG_MULTIPLIER) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE;
  };
}

function randomInteger(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

function pick(random, choices) {
  return choices[Math.floor(random() * choices.length)];
}

function pickSeveral(random, choices, count) {
  const remaining = [...choices];
  const picked = [];
  while (picked.length < count && remaining.length > 0) picked.push(remaining.splice(Math.floor(random() * remaining.length), 1)[0]);
  return picked;
}

function roundToCents(euros) {
  return Math.round(euros * CENTS_PER_EURO) / CENTS_PER_EURO;
}

function formatDate(time) {
  return new Date(time).toISOString().slice(0, 10);
}
