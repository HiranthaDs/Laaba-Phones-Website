export const homeTitle = "Laaba Phones Gampaha | iPhones & Google Pixel Phones";
export const homeDescription = "Compare new and pre-owned iPhones, Google Pixel phones and accessories at Laaba Phones in Gampaha. Browse prices, ask about stock and visit our local store.";
export const localCollections = [
  {
    slug: "google-pixel-gampaha", title: "Google Pixel phones in Gampaha",
    description: "Explore Google Pixel phones at Laaba Phones, Gampaha. Compare listed prices, storage and condition, and ask about Pixel 10 availability before visiting.",
    answer: "Looking for a Google Pixel in Gampaha? Browse the Pixel listings at Laaba Phones, then send the exact model and storage you want on WhatsApp to 077 901 9714. Our team can confirm the unit, price and availability before you travel.",
    sections: [
      ["Compare the exact Pixel variant", "Check the model, storage, condition and included accessories together. A Pixel, Pixel Pro and Pixel Pro XL are different devices; a series name alone is not enough for a price comparison. Ask about the specific unit's warranty and any repair history."],
      ["Planning to buy a Pixel 10?", "Ask which Pixel 10 models and capacities are available today. If the model you want is not listed below, contact the store about availability. An enquiry does not reserve stock; confirm the exact device and collection arrangements with our team."],
      ["Try your everyday setup in Gampaha", "Bring your SIM and check the calls, mobile data and features you rely on with the exact handset. Ask about the model's network and SIM support before paying. Compare its camera and screen in person at our Gampaha store."],
    ],
    faqs: [
      ["Where can I ask about Google Pixel phones in Gampaha?", "Contact Laaba Phones on 077 901 9714 or visit the store at 3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy, Gampaha. Send your preferred Pixel model and storage before visiting."],
      ["Is the Google Pixel 10 in stock?", "Availability changes. Check the Pixel 10 listings and ask Laaba Phones to confirm today's stock, condition and price for the exact variant. If no Pixel 10 is listed, contact the team before travelling."],
      ["Can I compare new and pre-owned Pixel phones?", "The catalogue labels condition when it is available. Compare the listed units and ask about battery condition, repair history and warranty for each device. A model may not be available in both conditions."],
    ],
    guideSlugs: ["google-pixel-buying-guide-gampaha", "pixel-10-gampaha-buying-checklist", "iphone-or-pixel-gampaha"],
  },
  {
    slug: "iphones-gampaha", title: "iPhones in Gampaha",
    description: "Browse iPhones at Laaba Phones in Gampaha. Compare new and pre-owned models, storage and listed prices, then confirm battery condition, warranty and stock.",
    answer: "Shopping for an iPhone in Gampaha? Laaba Phones lets you compare the listed models and prices online, then check the exact handset in store. Send us the model, storage and preferred condition on WhatsApp to confirm your options.",
    sections: [
      ["Compare iPhones on the same terms", "Use the full model name, capacity and condition when comparing prices. An iPhone Pro, Pro Max and standard model can differ substantially. For a pre-owned device, ask about battery health and known repairs as well as the price."],
      ["Check the handset before purchase", "Try the screen, cameras, microphones, speakers, charging and biometric unlock. Check the model and capacity in Settings. Ask the team to explain any account lock, network restriction or parts message before agreeing to buy."],
      ["Plan the total upgrade cost", "Confirm the handset price, included cable or charger and any accessories you need. If you are exchanging your current phone, send its model and condition first and ask how the final exchange value will be assessed."],
    ],
    faqs: [
      ["Where is Laaba Phones in Gampaha?", "Laaba Phones is at 3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy, Gampaha. Use the store directions link or call 077 901 9714 before setting off."],
      ["How do I check today's iPhone price?", "Open the listing for the exact iPhone model, storage and condition. Send that listing to Laaba Phones to confirm the final price and availability. Prices for different capacities or conditions should be compared separately."],
      ["Can I exchange my current phone for an iPhone?", "Use Exchange my phone in the Need help menu to send your device details. The team will explain the inspection and confirm the exchange value and any balance before you decide."],
    ],
    guideSlugs: ["buying-an-iphone-in-gampaha", "pre-owned-iphone-checklist-gampaha", "iphone-or-pixel-gampaha"],
  },
];

export function matchesLocalCollection(product, slug) {
  if (product.category !== "Mobile") return false;
  return slug === "google-pixel-gampaha"
    ? /google|pixel/i.test(`${product.Brand} ${product.Product_Name}`)
    : /iphone/i.test(product.Product_Name);
}

export const localQuestions = [
  ["Where can I compare phones in Gampaha?", "Visit Laaba Phones at 3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy, Gampaha. Browse our catalogue first and call 077 901 9714 to confirm the exact devices you want to see."],
  ["How do I check iPhone or Google Pixel availability?", "Open a product listing and send the model, storage and condition to Laaba Phones on WhatsApp. Our team will confirm the current price and stock before you visit or place an order."],
];
