/**
 * The Bluewater profile (Concept A), written in OpenUI Lang with the stock components of
 * `@openuidev/intelligent-ui-library`. Each section is its own program, so it can have an anchor
 * and a chat reply can reuse it. `{{assets}}` becomes an absolute URL: `Image` rejects relative ones.
 */
export type Section = { id: string; nav?: string; program: string };

export const HERO = String.raw`
root = Row([identity, badges], 6, "start", "between", true)
identity = Box([nameRow, actions], "col", 6, null, null, null, false, "680px")
nameRow = Row([Box([logo], "col", null, null, null, "xl", false, 64), Title("Bluewater Vacation Homes", "3xl")], 4)
logo = Box([Image("{{assets}}/bluewater-logo.png", "Bluewater Vacation Homes logo", 1, "xl", "contain")], "col", null, null, "#ffffff")
actions = Row([contactBtn, siteBtn, saveBtn, shareBtn], 3, "center", "start", true)
contactBtn = Button("Contact Bluewater", @ToAssistant("contact"), "solid", "primary", "lg")
siteBtn = Button("Visit website", @OpenUrl("https://bluewatervacationhomes.com"), "outline", "primary", "lg", "arrow-up-right")
saveBtn = IconButton("heart", @ToAssistant("save"), "Save", "outline")
shareBtn = IconButton("share", @ToAssistant("share"), "Share", "outline")
badges = Row([Badge("Verified by Comparent", "neutral", "shield-check"), sponsored], 3, "center", "start", true)
sponsored = Popover([Text(["Sponsored ", Icon("info", "sm")], "sm", null, "medium")], [Text("**Sponsored.** Bluewater pays for placement on Comparent. Ratings and awards aren't paid for.", "sm")])
`;

export const STATS = String.raw`
root = Grid(@Each(stats, "s", Card([Icon(s.icon, "md", "info"), Title(s.value, "2xl"), Caption(s.label)], "outline", 2, 5)), 5, 150, 4)
stats = [{icon: "star", value: "5.0", label: "Owner rating (11 reviews)"}, {icon: "house", value: "103", label: "Homes managed"}, {icon: "calendar", value: "2009", label: "17 years managing"}, {icon: "eye", value: "24", label: "Homeowner views in the last 30 days"}, {icon: "map-pin", value: "92109", label: "HQ in San Diego, CA"}]
`;

const overview = String.raw`
root = Col([award, reasonsTitle, reasons])
award = Row([Box([Card([awardRow], "outline", 3, 5)], "col", null, null, null, null, false, "500px")])
awardRow = Row([Box([Box([Image("{{assets}}/market-leader-winter-2026.png", "Market Leader Winter 2026 award", 0.83, "sm", "contain")], "col")], "col", null, null, null, null, false, 68), Col([Title("Market Leader Winter 2026", "md"), Text("Awarded to the top 1% of vacation rental managers with verified guest and owner excellence.", "sm", "muted")], 1)], 5)
reasonsTitle = Title("Top reasons owners choose Bluewater", "md")
reasons = Grid(@Each(reasonList, "r", Row([Box([Icon(r.icon, "sm", "info")], "col", null, 3, "#f5f5f5", "md"), Text(r.text, "md")], 4, "center")), 2, 300, 5)
reasonList = [{icon: "wrench", text: "Cleaning, repairs and inspections are done by Bluewater staff, not contractors."}, {icon: "wallet", text: "Paid monthly from a trust account. A statement comes with every payout."}, {icon: "message-circle", text: "Reps 7 days a week by text, email or phone."}, {icon: "map-pin", text: "Manages 5 markets in California"}]
`;

const about = String.raw`
$full = false
root = Col([Title("About Bluewater", "xl"), summary, Caption("Summary written by Comparent from the company's description"), toggle, $full ? own : null])
summary = Text("A full-service manager of upscale and luxury coastal homes. The company says it is San Diego's top-rated local manager with 30,000+ guest stays, draws many direct bookings, and runs a full in-house team from maintenance to quality checks.", "md")
toggle = Button($full ? "Show less" : "Show more", @Set($full, !$full), "outline", "primary", "md")
own = Card([Title("In Bluewater's own words", "md"), Caption("Written by Bluewater Vacation Homes"), Text("Established in San Diego in 2009, Bluewater Vacation Homes is a full-service and highly experienced short-term rental manager, specializing in upscale and luxury properties along coastal San Diego County. Our ideal Homeowner Partner takes great pride in their property and in sharing their home with guests to experience what it's like to live in one of the best places in the country. Bluewater Vacation Homes has earned the position as the top-rated local manager in San Diego with hosting over 30,000 guest stays. Our web presence and reputation drive a significant amount of direct bookings and allows Bluewater to be included in several exclusive booking channels instead of only relying on Airbnb and Vrbo. Bluewater employs many of the most sophisticated software tools available for operations and revenue management and financial reporting. In order to deliver 5 star service to our guests and Homeowner-Partners, we have assembled an exceptional team of professionals, who care a great deal about the properties we manage, the guests we host and the homeowners we serve. Maintenance, inspectors, sales and marketing, hospitality, housekeeping coordinators, homeowner services, quality assurance and inventory team members are all focused on delivering a superior product and experience. We invite you to contact us and learn more about The Bluewater Difference!", "md")], "soft", null, 6)
`;

const where = String.raw`
root = Col([Title("Where they manage", "xl"), Row([map, list], 8, "center", "start", true)], 5)
map = Box([Box([Image("{{assets}}/markets-map.png", "Illustration of a map with location pins", 1.35, "lg", "contain")], "col")], "col", null, null, null, null, false, 280)
list = Box([Text("103 homes in 5 California markets, all within 25 miles of their San Diego office.", "md"), Col(@Each(markets, "m", Col([Row([Text(m.name, "md", null, "medium"), Spacer(), Text(m.homes, "md", "muted")]), Divider()], 3)), 3)], "col", 5, null, null, null, false, "620px")
markets = [{name: "San Diego", homes: "95 homes"}, {name: "Del Mar", homes: "4 homes"}, {name: "Coronado", homes: "3 homes"}, {name: "Encinitas", homes: "1 home"}, {name: "La Jolla", homes: "Not reported"}]
`;

const offer = String.raw`
root = Col([Title("What they offer owners", "xl"), services], 5)
services = Grid(@Each(names, "s", Row([Icon("check", "sm", "success"), Text(s, "md")], 3)), 2, 260, 3)
names = ["Trust accounting", "Property inspections", "Revenue management and dynamic pricing", "Local ownership", "Guest screening and ID checks", "Guest damage and deposit cover", "Local support, 24/7", "Tax compliance and remittance", "Commercial laundry", "In-house cleaning", "Keyless entry", "SmartHome", "Unlimited owner use"]
`;

const contact = String.raw`
$first = ""
$last = ""
$email = ""
$property = ""
$message = ""
root = Col([Card([Row([intro, enquiry], 8, "start", "between", true)], "outline", null, 8)])
intro = Box([Title("Talk to Bluewater", "xl"), Text([Icon("star", "sm", "info"), " **5.0** · 11 owner reviews"], "sm"), Text("Ask about rates, availability in your area or how they'd run your home.", "md", "muted"), Col(@Each(facts, "f", Col([Row([Text(f.label, "sm", "muted"), Spacer(), Text(f.value, "sm", null, "semibold")]), Divider()], 3)), 3)], "col", 4, null, null, null, false, "440px")
facts = [{label: "Homeowner reps", value: "7 days a week"}, {label: "Commission", value: "Not published"}, {label: "Owner payouts", value: "Monthly"}]
enquiry = Box([enquiryForm], "col", null, null, null, null, false, "600px")
enquiryForm = Form([Grid([Input($first, "First name", "text", null, {required: true}), Input($last, "Last name", "text", null, {required: true})], 2, 200, 4), Input($email, "Your email", "text", null, {required: true, email: true}), Input($property, "Where is your property?", "text", "Street, city, ZIP", {required: true}), TextArea($message, "Message", null, 4, {required: true}), Button("Send message", @ToAssistant("send-message"), "solid", "primary", "lg"), Caption("Bluewater sees your name, email and message, and replies to you directly.")])
`;

const size = String.raw`
root = Col([heading, Col(@Each(sources, "s", Card([Label(s.source), Grid(@Each(s.stats, "k", Col([Title(k.value, "2xl"), Caption(k.label)], 1)), 5, 130, 5), Grid([Col([Title("Property by type", "sm"), Row([Box([Chart("donut", s.types, "type", ["share"], "number")], "col", null, null, null, null, false, 150), Box(@Each(s.types, "d", Row([Box([], "col", null, null, d.color, "full", false, 12, 12), Text(d.type, "sm"), Spacer(), Text(d.share + "%", "sm", null, "semibold", false, false, true)], 2)), "col", 1, null, null, null, false, 132)], 3)], 3), Col([Title("Bedroom mix", "sm"), Row([Box([Chart("donut", s.beds, "type", ["share"], "number")], "col", null, null, null, null, false, 150), Box(@Each(s.beds, "d", Row([Box([], "col", null, null, d.color, "full", false, 12, 12), Text(d.type, "sm"), Spacer(), Text(d.share + "%", "sm", null, "semibold", false, false, true)], 2)), "col", 1, null, null, null, false, 132)], 3)], 3)], 2, 300, 8)], "outline", 6, 7)), 5), disclaimer])
heading = Col([Title("How big is the business?", "xl"), Text("Bluewater Vacation Homes manages about 103 properties, as reported by the company.", "md"), Caption("Reported by the property manager, not independently verified.")], 2)
sources = [company, sourceA, sourceB]
company = {source: "Reported by Bluewater", stats: [{value: "105", label: "Active properties"}, {value: "$839", label: "Average annual daily rate"}, {value: "69%", label: "Average annual occupancy"}, {value: "48%", label: "Direct bookings"}, {value: "6 minutes", label: "Average guest response time"}], types: [{type: "Homes", share: 59, color: "#fdedb5"}, {type: "Condos", share: 38, color: "#b6dfe2"}, {type: "Other", share: 3, color: "#ffccbc"}], beds: [{type: "6+ bed", share: 6, color: "#c1e7d2"}, {type: "5 bed", share: 13, color: "#cacbe8"}, {type: "4 bed", share: 30, color: "#fdedb5"}, {type: "3 bed", share: 30, color: "#b6dfe2"}, {type: "2 bed", share: 21, color: "#ffccbc"}, {type: "1 bed", share: 1, color: "#f1beda"}]}
sourceA = {source: "[SOURCE A: name missing in the design]", stats: [{value: "96", label: "Active properties"}, {value: "$761", label: "Average daily rate"}, {value: "52%", label: "Occupancy"}, {value: "26.5", label: "Reviews per property"}], types: [{type: "Homes", share: 51, color: "#fdedb5"}, {type: "Condos", share: 41, color: "#b6dfe2"}, {type: "Other", share: 8, color: "#ffccbc"}], beds: [{type: "6+ bed", share: 6, color: "#c1e7d2"}, {type: "5 bed", share: 9, color: "#cacbe8"}, {type: "4 bed", share: 28, color: "#b6dfe2"}, {type: "3 bed", share: 34, color: "#fdedb5"}, {type: "2 bed", share: 19, color: "#ffccbc"}, {type: "1 bed", share: 3, color: "#f1beda"}]}
sourceB = {source: "[SOURCE B: name missing in the design]", stats: [{value: "102", label: "Active properties"}, {value: "$804", label: "Average daily rate"}, {value: "47%", label: "Occupancy"}, {value: "15.1", label: "Reviews per property"}], types: [{type: "Homes", share: 52, color: "#fdedb5"}, {type: "Condos", share: 39, color: "#b6dfe2"}, {type: "Other", share: 9, color: "#ffccbc"}], beds: [{type: "6+ bed", share: 3, color: "#f1beda"}, {type: "5 bed", share: 9, color: "#cacbe8"}, {type: "4 bed", share: 25, color: "#b6dfe2"}, {type: "3 bed", share: 38, color: "#fdedb5"}, {type: "2 bed", share: 19, color: "#ffccbc"}, {type: "1 bed", share: 6, color: "#c1e7d2"}]}
disclaimer = Caption("The metrics and data displayed above are sourced from publicly available information. While Comparent strives to ensure that this information is reliable, please note that the data is not guaranteed for accuracy and should be independently verified. We disclaim any liability for any inaccuracies or omissions in these metrics.")
`;

const reviews = String.raw`
$sort = "written"
$open = ""
root = Col([score, breakdown, toolbar, reviewGrid, $sort == "written" ? ratingsOnly : null, footer])
score = Col([Title("5.0", "2xl"), Title("Rated by homeowners", "xl"), Text([Icon("shield-check", "sm"), " Companies can't pay to change or remove reviews."], "sm", "muted")], 2, "center")
breakdown = Grid([overall, categories], 2, 300, 8)
overall = Card([Title("Overall rating", "sm"), Col(@Each(bars, "b", Row([Text(b.stars, "xs", null, null, false, false, true), Box([], "row", null, null, b.color, "full", false, null, 5, 1)], 3)), 2)], "outline", 3, 5)
bars = [{stars: "5", color: "#243a76"}, {stars: "4", color: "#e0e0e0"}, {stars: "3", color: "#e0e0e0"}, {stars: "2", color: "#e0e0e0"}, {stars: "1", color: "#e0e0e0"}]
categories = Grid(@Each(categoryList, "c", Card([Icon(c.icon, "md", "info"), Text(c.name, "sm", null, "medium"), Text("5.0", "md", null, "semibold")], "outline", 1, 4)), 3, 120, 3)
categoryList = [{icon: "sparkles", name: "Cleanliness"}, {icon: "coins", name: "Financial"}, {icon: "wrench", name: "Maintenance"}, {icon: "message-circle", name: "Responsiveness"}, {icon: "handshake", name: "Service"}]
toolbar = Row([Title("11 owner reviews", "md"), Spacer(), Box([Select($sort, [{value: "written", label: "Written reviews first"}, {value: "recent", label: "Most recent"}, {value: "oldest", label: "Oldest first"}], "Sort by")], "col", null, null, null, null, false, 220)], 4, "end", "between", true)
written = @Filter(all, "text", "!=", "")
shown = $sort == "written" ? @Sort(written, "iso", "desc") : $sort == "recent" ? @Sort(all, "iso", "desc") : @Sort(all, "iso")
reviewGrid = Grid(@Each(shown, "r", Card([Row([Box([Text(r.initials, "xs", null, "semibold")], "col", null, null, "#f5f5f5", "full", false, 40, 40, null, "center", "center"), Col([Text(r.name, "sm", null, "semibold"), Caption("Homeowner on Comparent · " + r.date)], 0)], 3), Text("★★★★★ 5.0 in all five categories", "xs", "muted"), r.text == "" ? Text("Rating only, no written review", "sm", "muted", null, true) : Text(r.text, "md", null, null, false, false, false, $open == r.initials ? 40 : 3), Row([r.long ? Button($open == r.initials ? "Show less" : "Show more", @Set($open, $open == r.initials ? "" : r.initials), "outline", "primary", "sm") : null, Spacer(), Button("Report", @ToAssistant("report"), "ghost", "primary", "sm", "flag")])], "outline", 3, 5)), 2, 300, 4)
ratingsOnly = Col([Title("Ratings without a review", "md"), Text("**Worsh L.** · 18 December 2026 · ★★★★★ 5.0 in all five categories", "sm")], 2)
footer = Row([Button("Show all 11 reviews", @ToAssistant("all-reviews"), "outline", "primary", "lg"), Button("Write a review", @ToAssistant("write-review"), "outline", "primary", "lg")], 3, "center", "start", true)
all = [{initials: "KG", name: "Kasha G.", iso: "2026-12-15", date: "15 December 2026", long: true, text: "I have had the pleasure of working with Bluewater Vacation Homes for over five years, entrusting them with the management of my historic Spanish-style home in Old Town San Diego. I couldn't be happier with the level of service, support, and professionalism they have consistently provided. Managing a vacation rental property requires attention to detail, responsiveness, strong communication, and a team you can trust. Bluewater has consistently delivered on all fronts. Their team is knowledgeable, attentive, dependable, and genuinely committed to providing excellent service. What I appreciate most is the confidence and peace of mind that comes from knowing my property is in capable hands. They have been wonderful to work with, are responsive when support is needed, and demonstrate a level of professionalism that makes a real difference as a property owner. After more than five years, I can confidently say that Bluewater Vacation Homes has exceeded my expectations. I highly recommend them to any property owner looking for a management company that delivers outstanding service, genuine support, and professionalism. A well-deserved five stars across the board!"}, {initials: "KH", name: "K H.", iso: "2025-09-17", date: "17 September 2025", long: true, text: "Bluewater Vacation Homes has managed my duplex at Windansea Beach in La Jolla for the past 10 years, and their service has been exceptional. The team is professional, responsive, and attentive to both my property and the guests who stay there. They handle everything—bookings, maintenance, and guest services—so I have complete peace of mind. After a decade with them, I can confidently say they are trustworthy, dependable, and a true partner. Highly recommend!"}, {initials: "MK", name: "Matt K.", iso: "2025-03-27", date: "27 March 2025", long: true, text: "I have the highest regard for the team at Bluewater Vacation homes and recommend them for either the management of your home or to rent a home from. You will find the upmost service and professionalism from start to finish!"}, {initials: "LM", name: "LLC m.", iso: "2024-05-18", date: "18 May 2024", long: true, text: "My property is not just a number on a spreadsheet for Bluewater. They care about my property and guests. Bluewater ownership and staff are smart and responsive and invaluable."}, {initials: "WL", name: "Worsh L.", iso: "2026-12-18", date: "18 December 2026", long: false, text: ""}]
`;

const guests = String.raw`
root = Col([Col([Title("How guests rate their homes", "xl"), Text("Collected by Comparent in November 2026", "sm", "muted")], 1), Grid(@Each(sites, "s", Card([Row([Col([Text(s.name, "md", null, "semibold"), Caption(s.count)], 0), Spacer(), Row([Title(s.rating, "2xl"), Text("★", "lg", "info")], 1)])], "outline", null, 5)), 3, 260, 4)])
sites = [{name: "Airbnb", count: "5,841 guest reviews", rating: "4.8"}, {name: "Vrbo", count: "523 guest reviews", rating: "4.8"}, {name: "Google", count: "1,909 guest reviews", rating: "4.9"}]
`;

const trust = String.raw`
root = Col([Title("What's been checked by Comparent and what's not", "xl"), Grid([checked, declared], 2, 320, 5)])
checked = Card([Text([Icon("check", "sm", "success"), " Checked by Comparent"], "md", "success", "semibold"), Col(@Each(checks, "c", Row([Box([Box([Image("{{assets}}/" + c.img, c.name, 1, "sm", "contain")], "col")], "col", null, null, null, null, false, 44), Col([Text(c.name, "md", null, "semibold"), Text(c.detail, "sm", "muted")], 0)], 4)), 5)], "outline", 5, 6)
checks = [{img: "identity-verified.png", name: "Identity verified", detail: "The company is real, and the person running this profile works there."}, {img: "market-leader-winter-2026.png", name: "Market Leader, Winter 2026", detail: "An award from Comparent. It isn't paid for."}]
declared = Card([Text("Declared by the company, not checked", "md", null, "semibold"), Grid(@Each(memberships, "m", Row([Box([Box([Image("{{assets}}/" + m.img, m.name + " logo", 1, "sm", "contain")], "col")], "col", null, 1, "#ffffff", "md", true, 44), Text(m.name, "sm", null, "medium")], 3)), 2, 140, 4)], "outline", 5, 6)
memberships = [{img: "airbnb-superhost.png", name: "Airbnb Superhost"}, {img: "bbb-member.png", name: "BBB Member"}, {img: "breezeway.png", name: "Breezeway Safety Certified"}, {img: "marriott-homes-villas.png", name: "Marriott Homes & Villas"}, {img: "the-100-collection.png", name: "The 100 Collection"}, {img: "vrbo-premier-partner.png", name: "Vrbo Premier Partner"}, {img: "vrma-member.png", name: "VRMA Member"}]
`;

const team = String.raw`
root = Col([Title("How Bluewater reports to owners", "xl"), Row([portraits, ways], 10, "center", "start", true)], 5)
portraits = Row([Box([Box([Image("{{assets}}/team-1.webp", "", 1, "full")], "col")], "col", null, null, null, "full", false, 56), Box([Box([Image("{{assets}}/team-2.png", "", 1, "full")], "col")], "col", null, null, null, "full", false, 100), Box([Box([Image("{{assets}}/team-3.webp", "", 1, "full")], "col")], "col", null, null, null, "full", false, 56)], 1)
ways = Box(@Each(wayList, "w", Col([Text(w.name, "md", null, "semibold"), Text(w.detail, "sm", "muted")], 0)), "col", 4, null, null, null, false, "480px")
wayList = [{name: "Dedicated homeowner services", detail: "Reps by text, email or phone, 7 days a week."}, {name: "Owner portal", detail: "Activity and revenue for each home."}, {name: "Monthly statement", detail: "Sent with every payout."}]
`;

const know = String.raw`
root = Col([Title("Things to know before you sign", "xl"), Col(@Each(topics, "t", Col([Row([Box([Icon(t.icon, "md", "info"), Title(t.name, "md")], "col", 2, null, null, null, false, 280), Box([Text(t.text, "md", "muted")], "col", null, null, null, null, false, "840px")], 3, "start", "between", true), Divider()], 6)), 6), Caption("Last updated by Bluewater Vacation Homes on 19 December 2026")], 7)
topics = [{icon: "coins", name: "Commission and costs", text: "We offer several options tailored to our Homeowner Partner's Specific needs. We invite inquiries to discuss specific needs and we will develop a customized plan at a competitive rate."}, {icon: "megaphone", name: "Marketing strategies", text: "BluewaterVacationHomes.com and BWVH.com are well established and generate a significant amount of direct bookings from search engine traffic with first page rankings for the most popular search terms. Bluewater's homes are listed on major OTA channels, such as VRBO, and Airbnb, Expedia and Hometogo, and as well as on niche and luxury channels such as PlumGuide, Top Villas, Resorts and Lodges, select travel agencies among others. We are proud of Bluewater’s inclusion in The 100 Collection, a curated directory of the top vacation managers in the country, and our selection as an inaugural partner with American Express Select Homes and Retreats and Homes and Villas by Marriott, which expands our reach to thousands of desirable Platinum cardholders and Bonvoy loyalists world-wide."}, {icon: "wrench", name: "Cleaning and maintenance", text: "Bluewater has 15 years of experience managing high-end coastal properties and is well-equipped to deal with the demands of high-end guests and properties. Bluewater has assembled an exceptional team of professionals, who care a great deal about the properties we manage, the guests we host and the homeowners we serve. Maintenance, inspectors, sales and marketing, hospitality, housekeeping coordinators, homeowner services, quality assurance and inventory team members are all focused on delivering a superior product and experience."}, {icon: "landmark", name: "Financial management", text: "Bluewater utilizes Trust Accounting for all funds received. Homeowners are paid once monthly for all departures occurring during the previous month. To address market dynamics, competition and data-driven decisions, Bluewater employs a dedicated Revenue Manager in house and a industry leading company utilizing a robust rate pricing tool, and data scrapers to help track demand and historical data. By leveraging these powerful tools, we can make real-time adjustments and effectively optimize pricing strategies down to the property level, leading to increased performance and profitability for our Homeowner Partners."}, {icon: "cpu", name: "Technology", text: "Bluewater offers a full complement of management and guest services by utilizing a robust tech stack and the same distribution platforms as large national management companies. TravelNet Solutions provides platforms specifically tailored to the hospitality space. Track PMS offers a full operational dashboard, homeowner portal, financial reporting, and integration to major OTA platforms. The Atlas website/booking engine and the CRM and custom electronic guest guides are essential for communication, bookings and a superior guest experience. Breezeway software for scheduling housekeeping, inspections, and maintenance, with customizable checklists and photo documentation. Point Central provides algorithmically coded door locks and thermostat controls, ID and credit card verification is provided by Guest Ranger and NoiseAware is used for home decibel monitoring to ensure good guest behavior."}, {icon: "star", name: "What sets them apart", text: "Established in San Diego in 2009, Bluewater Vacation Homes is a full-service and highly experienced short-term rental manager, specializing in upscale and luxury properties along coastal San Diego County. Bluewater is “right sized”, meaning large enough to have a substantial presence in the market, but without too many properties, where personal attention can be lost. All of our staff are locally based, and all of our homes are nearby our offices so we can respond to guest and homeowner needs promptly. Bluewater Vacation Homes has earned the position as a top-rated local manager in San Diego. We have hosted over 30,000 guest stays, are A+ rated by the BBB, recognized as a Premier Host on VRBO, achieved Airbnb Superhost with over 3500 reviews, more than 600 5-Star ratings on Google and over 1000 4.9-Star ratings on Birdeye, an online review aggregator."}, {icon: "shield", name: "Guest damage", text: "We offer a vacation rental damage protection policy that covers accidental damages not caused by negligence. Certain homes and certain cases require a refundable security deposit."}, {icon: "trending-up", name: "Revenue management", text: "Bluewater Vacation Homes utilizes an industry leading dynamic pricing tool and demand software specific to our market to ensure we are leaders in rates and occupancy."}, {icon: "users", name: "Community and reputation", text: "The founder of Bluewater Vacation Homes is a native San Diegan and is passionate about the community. He has served as a founding member of Share San Diego and the San Diego Short Term Rental Alliance, and is active in advocacy efforts to ensure visitors to our city have the opportunity to experience and enjoy all that San Diego has to offer. We are active members of the San Diego Tourism Authority and the Pacific Beach Town Council and have served on advisory boards for the Mission Beach Town Council."}]
`;

export const SECTIONS: Section[] = [
  { id: "overview", nav: "Overview", program: overview },
  { id: "about", program: about },
  { id: "where", nav: "Where they manage", program: where },
  { id: "offer", nav: "What they offer", program: offer },
  { id: "contact", nav: "Talk to Bluewater", program: contact },
  { id: "size", nav: "Business size", program: size },
  { id: "reviews", nav: "Reviews", program: reviews },
  { id: "guest-ratings", program: guests },
  { id: "trust", nav: "Trust", program: trust },
  { id: "team", nav: "Your team", program: team },
  { id: "know", nav: "Things to know", program: know },
];
