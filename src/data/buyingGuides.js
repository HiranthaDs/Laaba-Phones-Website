import { localBuyingGuides } from "./localBuyingGuides.js";

export const whyTitle = "Why Laaba Phones | Phone warranties, exchanges and support in Gampaha";
export const whyDescription = "Learn about Laaba Phones’ 5-year software warranty and 6-month phone-to-phone warranty, explore customer photos and plan your visit to our Gampaha store.";
export const blogTitle = "Phone buying guides | Laaba Phones Gampaha";
export const blogDescription = "Phone buying guides from Laaba Phones in Gampaha: iPhones, Google Pixel, Pixel 10 enquiries, pre-owned checks, exchanges, storage and warranty questions.";

export const warranties = [
  { title: "5-year software warranty", text: "If your phone develops a software issue, contact our Gampaha team. Tell us the model, what appears on the screen and when the issue started. Keep your purchase details handy so we can check your coverage and explain the next step." },
  { title: "6-month phone-to-phone warranty", text: "Ask us how phone-to-phone coverage applies to the device you are buying. Before purchase, confirm which faults qualify, how the device is assessed and how a replacement is arranged." },
];

export const guides = [
  ...localBuyingGuides,
  {
    slug: "checking-a-pre-owned-phone",
    title: "What to check on a pre-owned phone",
    description: "A hands-on inspection you can do at the counter, from checking the display in daylight to recording the warranty details before you leave.",
    image: "pre-owned-phone-inspection",
    alt: "Two people inspecting a phone across a shop counter",
    sections: [
      ["Start with the device you will take home", "Ask to see the exact unit from the listing. In Settings, read the model name and storage capacity, then compare them with the listing. Two phones can look identical from the front and have different storage, so check before comparing prices. Ask what comes with this particular unit and whether the box shown belongs to it."],
      ["Try the screen, cameras and sound", "Open a light background and a dark one to look for marks that disappear on a colourful wallpaper. Type across the full keyboard and drag an icon around the edges of the screen. Take a close-up photo, focus on something across the room and play back a short clip with sound. If you take a lot of calls, listen through both the earpiece and the loudspeaker."],
      ["Ask about the battery and repair history", "Ask the team to show the battery information that the phone makes available. A percentage is one part of the picture. Explain how long you spend on maps, video calls or games and ask what to expect from this unit. Ask whether the screen, battery or other components have been replaced and which details the seller can confirm."],
      ["Write down what you agreed", "Before paying, check the price, included accessories and warranty terms against your purchase record. At Laaba Phones, ask about the 5-year software warranty and the 6-month phone-to-phone warranty separately. Keep the store contact and purchase record together so you can identify the device if you need help later."],
    ],
    action: "Browse pre-owned phones", to: "/phones?condition=preowned",
  },
  {
    slug: "choosing-phone-storage-and-ram",
    title: "How much storage and RAM do you use?",
    description: "Use the phone you already own to estimate space for photos, downloads and apps, then compare the memory options on your shortlist.",
    image: "iphone-storage-planning",
    alt: "A phone beside illustrations of media files and storage",
    sections: [
      ["Read your own storage breakdown", "Open the storage screen in Settings on your current phone. Write down the total capacity, the amount used and the two largest categories. A person who records family videos every week will plan differently from someone who streams music and clears downloads after each trip. Your own numbers make a better starting point than a generic recommendation."],
      ["Count what you keep offline", "Include downloaded films, playlists, maps, chat attachments and games. Look inside the apps you use most because their saved files can grow long after installation. If you already remove photos to install an update, allow more room in your next phone. If most of your library lives in cloud storage, still allow space for the files you want to open away from Wi-Fi."],
      ["Compare RAM separately", "Storage holds files and installed apps. RAM gives running apps working space. When comparing phones, write each value on its own line. A listing that says 8 GB and 256 GB may use the smaller figure for RAM. Confirm both figures for the exact variant and ask whether any advertised memory includes a virtual memory feature."],
      ["Make a like-for-like shortlist", "Compare the same model, condition and included accessories before deciding what extra storage is worth to you. As a simple example, someone already using 115 GB on a 128 GB device has little room for a growing video library. Write down your current usage and ask the team to show the available capacities side by side."],
    ],
    action: "Compare available phones", to: "/phones",
  },
  {
    slug: "preparing-a-phone-for-exchange",
    title: "What to prepare for a phone exchange",
    description: "Find your model, describe its condition and tell the shop what comes in the box so your first exchange enquiry has the details that matter.",
    image: "iphone-shopping-ja-ela",
    alt: "A shopper comparing a handset with a store assistant",
    sections: [
      ["Copy the model from Settings", "Use the model name in the About screen. A suffix such as Plus, Pro or Ultra can identify a different device, even within the same series. Enter the built-in storage capacity and RAM as separate values. If your settings only show a model number, send that to the store and ask for help identifying the variant."],
      ["Describe the finish and what is included", "Look at the body under good light with the case removed. Enter the colour and lay out the box, cable and any other items you intend to hand over. Tick Full set with box when that describes your set. If you have the box but are missing an item, leave the box unticked and explain what you have in the WhatsApp conversation."],
      ["Give the team a useful picture of condition", "Mention visible scratches, dents, charging issues and any repairs you know about. A clear photo of each side in natural light can help the team understand your description. Keep personal messages and account details out of the photos. Ask what the team needs to inspect in person before confirming an exchange value."],
      ["Start the conversation and plan the handover", "Open Need help, choose Exchange my phone and use Send to WhatsApp to review the draft. Add the replacement model you are considering. Before handing over your device, make a backup and check that important photos, contacts and files open on another device. Agree the exchange value, any balance and the items included with both phones."],
    ],
    action: "View the Gampaha store", to: "/stores/gampaha",
  },
];

export function articleSchema(guide, site) {
  return {
    "@context": "https://schema.org", "@type": "BlogPosting",
    headline: guide.title, description: guide.description,
    image: `${site}/assets/seo/${guide.image}-1600.webp`,
    "@id": `${site}/blog/${guide.slug}#article`,
    url: `${site}/blog/${guide.slug}`,
    inLanguage: "en-LK",
    author: { "@type": "Organization", "@id": `${site}/#organization`, name: "Laaba Phones", url: `${site}/stores/gampaha` },
    publisher: { "@type": "Organization", "@id": `${site}/#organization`, name: "Laaba Phones", url: site, logo: { "@type": "ImageObject", url: `${site}/laaba-logo.png` } },
    ...(guide.datePublished && { datePublished: `${guide.datePublished}T09:00:00+05:30` }),
    ...(guide.dateModified && { dateModified: `${guide.dateModified}T09:00:00+05:30` }),
    ...(guide.sources && { citation: guide.sources.map(source => source.url) }),
    mainEntityOfPage: { "@type": "WebPage", "@id": `${site}/blog/${guide.slug}` },
  };
}
