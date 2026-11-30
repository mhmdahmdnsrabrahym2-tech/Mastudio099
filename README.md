# MA BUILDING — Premium Egyptian Architectural 3D Assets Marketplace

**A MA STUDIO PROJECT · FOUNDED BY MOHAMED AHMED**

MA BUILDING is a full-stack digital marketplace built with React, TypeScript, Tailwind CSS, Express, and Firebase (Authentication, Cloud Firestore, and Firebase Storage) for selling high-precision Egyptian architectural 3D models and building assets.

---

## Core Features

- **Bilingual Arabic-First RTL & English LTR Interface**: Instant language switching across all 19 customer pages and the Admin Dashboard.
- **Luxury Black & Gold Design System**: Deep obsidian (`#080808`), elevated charcoal (`#121212`), and brushed gold (`#D4AF37`).
- **Egyptian Architectural Categories**:
  - Residential Buildings
  - Commercial Buildings
  - Government Buildings
  - Mosques & Religious Buildings
  - Schools & Educational Buildings
- **Multi-Format Support**: `SKP`, `FBX`, `OBJ`, `GLB`, `GLTF`, `BLEND`, `ZIP`.
- **Protected Download Architecture**: Public product records never expose private download URLs. Protected archive locations are stored in `/productAssets/{productId}` and enforced by `firestore.rules`, accessible only to authorized administrators or verified buyers with an active `/downloadPermissions/{uid}_{productId}` grant.
- **Honest Test-Mode Checkout**: When no live payment provider (Paymob / Stripe) is configured, checkout explicitly declares Test Mode and records pending verification orders without simulating real payments.
- **Protected Admin Dashboard**: Full CRUD for products, preview images, downloadable ZIP archives, categories, customers, orders, download permissions, contact inquiries, and live sales statistics.
- **Project ZIP Export**: Export the clean source repository (without private keys or credentials) directly via `GET /api/export-project`.

---

## Local Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Firebase

1. Create a Firebase project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication** (Google Sign-In, and optionally Email/Password).
3. Create a **Cloud Firestore** database.
4. Enable **Firebase Storage** (optional for cloud file uploads; local server upload fallback is included).
5. Copy `firebase-applet-config.example.json` to `firebase-applet-config.json` and fill in your Firebase Web App credentials:

```bash
cp firebase-applet-config.example.json firebase-applet-config.json
```

6. Deploy the included security rules:

```bash
firebase deploy --only firestore:rules,storage
```

7. Authorize your administrator UID by creating a document in Firestore at `/admins/{YOUR_FIREBASE_UID}` with:

```json
{
  "uid": "YOUR_FIREBASE_UID",
  "email": "admin@yourdomain.com",
  "role": "super_admin",
  "createdAt": "<ServerTimestamp>"
}
```

### 3. Configure Environment Variables

```bash
cp .env.example .env
```

### 4. Run Development Server

```bash
npm run dev
```

The application and Express API run together on `http://localhost:3000`.

### 5. Build for Production

```bash
npm run build
npm start
```

### 6. Run Unit & Security Rules Tests

```bash
npx tsx --test src/utils/marketplace.test.ts firestore.rules.test.ts
```
