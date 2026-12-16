const BUILD_ENV =
  typeof import.meta.env === "object" && import.meta.env ? import.meta.env : {};

export const CONFIG = {
  siteUrl:
    BUILD_ENV.VITE_SITE_URL ||
    "https://laabaphones.com",
  siteName: "Laaba Phones",
  spreadsheetId: "1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8",
  csvUrl:
    BUILD_ENV.VITE_GOOGLE_SHEET_CSV_URL ||
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vR8dfTCDCTXKdmg_4uEXQmerySVLG9CEsuIwL5h_qucg24RCaVCoJe8tnVIVW8vWPmk1lE8gnl_gd2P/pub?output=csv",
  whatsapp: "94779019714",
  phone: "0779019714",
  phoneInternational: "+94779019714",
  email: "",
  reviewsUrl: "https://www.google.com/maps?cid=1920491911681389002",
  stores: [
    {
      slug: "gampaha",
      town: "Gampaha",
      name: "Laaba Phones Gampaha",
      branch: "Gampaha",
      streetAddress: "3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy",
      address: "3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy, Gampaha",
      mapQuery: "Laaba Phones Gampaha",
      latitude: 7.0940394,
      longitude: 79.9936803,
      embed:
        "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3959.275427373487!2d79.99368030000001!3d7.0940394!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3ae2fb004ada2915%3A0x1aa6f537edc7b1ca!2sLaaba%20Phones!5e0!3m2!1sen!2slk!4v1797165679901!5m2!1sen!2slk",
    },
  ],
  locations: ["3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy, Gampaha"],
  pageSize: 24,
  cacheMaxAge: 24 * 60 * 60 * 1000,
  adminApiUrl:
    BUILD_ENV.VITE_GOOGLE_APPS_SCRIPT_URL ||
    "https://script.google.com/macros/s/AKfycbwxzWZkQiL3HdK-wNzosDRvwUKs4vUr1SREKtGaxIOW8_qZijRLnK_Wp5umYyz415Yy-w/exec",
};

export const PLACEHOLDER_IMAGE =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
    <rect width="800" height="800" fill="#f2f3e9"/>
    <rect x="275" y="120" width="250" height="470" rx="55" fill="#25271f"/>
    <rect x="292" y="140" width="216" height="430" rx="42" fill="#fff"/>
    <circle cx="400" cy="350" r="82" fill="#25271f" fill-opacity=".06"/>
    <path d="M355 350h90M400 305v90" stroke="#a7b83c" stroke-width="13" stroke-linecap="round"/>
    <text x="400" y="680" text-anchor="middle" font-family="Arial" font-size="25" font-weight="700" fill="#687089" letter-spacing="7">LAABA PHONES</text>
  </svg>`);
