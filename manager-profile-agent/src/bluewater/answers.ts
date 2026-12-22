/**
 * Scripted answers for the "Ask about Bluewater" prototype, written in OpenUI Lang as a model would
 * write them. Every fact comes from the profile below it. Buttons send a prefixed message that
 * the page handles: `goto:<section>`, `ask:<answer>` or `use:<text for the contact form>`.
 */
export type Answer = { id: string; question: string; match: RegExp; program: string };

export const MARKETS = ["San Diego", "Del Mar", "Coronado", "Encinitas", "La Jolla"];

const charge = String.raw`
root = Col([Title("Bluewater doesn't publish its commission", "lg"), Text("They say they offer several options and a customized plan at a competitive rate, so you'll need to ask for a number.", "md"), Title("What the profile does say about money", "sm"), Col(@Each(facts, "f", Row([Icon("check", "sm", "success"), Text(f, "md")], 3, "center")), 2), draftCard, sources, more], 5)
facts = ["You're paid once a month, for all departures in the previous month.", "Owner funds are held in a trust account.", "A statement comes with every payout."]
draft = "What commission do you charge, what does it include, and which costs would I pay on top?"
draftCard = Card([Caption("A message you could send"), Text(draft, "md"), Row([Button("Use this message", @ToAssistant("use:" + draft), "solid", "primary", "md")])], "soft", 3, 5)
sources = Row([Caption("Stated by Bluewater, not checked by Comparent."), Button("See their full answer", @ToAssistant("goto:know"), "ghost", "primary", "sm")], 2, "center", "start", true)
more = Row([Button("What could my home earn?", @ToAssistant("ask:earn"), "outline", "primary", "sm"), Button("Who looks after my home?", @ToAssistant("ask:care"), "outline", "primary", "sm")], 2, "center", "start", true)
`;

const earn = String.raw`
$market = "Del Mar"
$beds = "3"
root = Col([Title("There's no earnings estimate for your home here", "lg"), Text("Nobody can tell you from this profile. What it does show is how Bluewater's homes perform on average, and the sources don't agree.", "md"), picker, local, Title("Average occupancy and nightly rate", "sm"), Col(@Each(figures, "x", Col([Row([Text(x.source, "sm", null, "medium"), Spacer(), Text(x.occupancy + "% occupied · " + x.rate + " a night", "sm", null, null, false, false, true)], 3, "center", "between", true), Row([Box([], "row", null, null, "#243a76", "full", false, null, 8, x.occupancy), Box([], "row", null, null, "#e0e0e0", "full", false, null, 8, 100 - x.occupancy)], 1)], 2)), 4), Text("These cover all their homes, not just yours, and may not be measured the same way. Before relying on any of them, ask what homes like yours earned.", "sm", "muted"), draftCard, sources, more], 5)
picker = Row([Box([Select($market, ["San Diego", "Del Mar", "Coronado", "Encinitas", "La Jolla"], "Where is your home?")], "col", null, null, null, null, false, 200), Box([Select($beds, [{value: "1", label: "1 bedroom"}, {value: "2", label: "2 bedrooms"}, {value: "3", label: "3 bedrooms"}, {value: "4", label: "4 bedrooms"}, {value: "5", label: "5 bedrooms"}, {value: "6+", label: "6 or more"}], "Bedrooms")], "col", null, null, null, null, false, 200)], 4, "end", "start", true)
local = Grid([Col([Title(@Find(markets, "name", $market).homes, "2xl"), Caption("managed by Bluewater in " + $market)], 1), Col([Title(@Find(mix, "beds", $beds).share, "2xl"), Caption("of their homes have " + @Find(mix, "beds", $beds).label)], 1)], 2, 150, 5)
markets = [{name: "San Diego", homes: "95 homes"}, {name: "Del Mar", homes: "4 homes"}, {name: "Coronado", homes: "3 homes"}, {name: "Encinitas", homes: "1 home"}, {name: "La Jolla", homes: "Not reported"}]
mix = [{beds: "1", share: "1%", label: "1 bedroom"}, {beds: "2", share: "21%", label: "2 bedrooms"}, {beds: "3", share: "30%", label: "3 bedrooms"}, {beds: "4", share: "30%", label: "4 bedrooms"}, {beds: "5", share: "13%", label: "5 bedrooms"}, {beds: "6+", share: "6%", label: "6 or more bedrooms"}]
figures = [{source: "Reported by Bluewater", occupancy: 69, rate: "$839"}, {source: "Source A", occupancy: 52, rate: "$761"}, {source: "Source B", occupancy: 47, rate: "$804"}]
draft = "I have a home in " + $market + " (bedrooms: " + $beds + "). What did similar homes you manage earn last year, after your fees?"
draftCard = Card([Caption("A message you could send"), Text(draft, "md"), Row([Button("Use this message", @ToAssistant("use:" + draft), "solid", "primary", "md")])], "soft", 3, 5)
sources = Row([Caption("Bedroom mix is reported by Bluewater. Not independently verified."), Button("See business size", @ToAssistant("goto:size"), "ghost", "primary", "sm")], 2, "center", "start", true)
more = Row([Button("What would they charge me?", @ToAssistant("ask:charge"), "outline", "primary", "sm"), Button("Who looks after my home?", @ToAssistant("ask:care"), "outline", "primary", "sm")], 2, "center", "start", true)
`;

const care = String.raw`
root = Col([Title("Bluewater's own staff, not contractors", "lg"), Text("Cleaning, repairs and inspections are all done in-house, by a team based near the homes.", "md"), Grid(@Each(facts, "f", Row([Icon(f.icon, "md", "info"), Col([Text(f.name, "md", null, "semibold"), Text(f.detail, "sm", "muted")], 0)], 4, "start")), 2, 260, 5), quote, Text([Badge("Not published", "warning"), " How often they inspect a home, or who your contact would be."], "sm"), draftCard, sources, more], 5)
facts = [{icon: "map-pin", name: "Close by", detail: "All homes are within 25 miles of their San Diego office."}, {icon: "clock", name: "Always reachable", detail: "Local support 24/7. Homeowner reps 7 days a week."}, {icon: "camera", name: "Work is documented", detail: "Cleaning, inspections and maintenance are logged with checklists and photos."}, {icon: "key-round", name: "Controlled access", detail: "Coded door locks and thermostat controls."}]
quote = Card([Text("“They handle everything—bookings, maintenance, and guest services—so I have complete peace of mind.”", "md"), Row([Caption("K H., homeowner on Comparent · 17 September 2025"), Button("Read reviews", @ToAssistant("goto:reviews"), "ghost", "primary", "sm")], 2, "center", "start", true)], "outline", 2, 5)
draft = "How often would you inspect my home, and who would be my day-to-day contact?"
draftCard = Card([Caption("A message you could send"), Text(draft, "md"), Row([Button("Use this message", @ToAssistant("use:" + draft), "solid", "primary", "md")])], "soft", 3, 5)
sources = Row([Caption("Stated by Bluewater, not checked by Comparent."), Button("See their full answer", @ToAssistant("goto:know"), "ghost", "primary", "sm")], 2, "center", "start", true)
more = Row([Button("What if a guest damages it?", @ToAssistant("ask:damage"), "outline", "primary", "sm"), Button("What would they charge me?", @ToAssistant("ask:charge"), "outline", "primary", "sm")], 2, "center", "start", true)
`;

const damage = String.raw`
root = Col([Title("Accidental damage is covered. Negligence isn't.", "lg"), Text("Bluewater offers a damage protection policy for accidents. Some homes and some cases also need a refundable security deposit.", "md"), Title("How they try to prevent it", "sm"), List([ListItem("Before the stay", "Guests go through ID and credit card checks."), ListItem("During the stay", "Noise levels are monitored to encourage good guest behavior."), ListItem("After an accident", "The damage policy applies, unless it was caused by negligence.")], "number"), Text([Badge("Not published", "warning"), " The cover limit, what counts as negligence, and who pays when it's excluded."], "sm"), draftCard, sources, more], 5)
draft = "What is the limit on your damage policy, and who pays if damage is caused by guest negligence?"
draftCard = Card([Caption("A message you could send"), Text(draft, "md"), Row([Button("Use this message", @ToAssistant("use:" + draft), "solid", "primary", "md")])], "soft", 3, 5)
sources = Row([Caption("Stated by Bluewater, not checked by Comparent."), Button("See their full answer", @ToAssistant("goto:know"), "ghost", "primary", "sm")], 2, "center", "start", true)
more = Row([Button("Who looks after my home?", @ToAssistant("ask:care"), "outline", "primary", "sm"), Button("What could my home earn?", @ToAssistant("ask:earn"), "outline", "primary", "sm")], 2, "center", "start", true)
`;

export const ANSWERS: Answer[] = [
  {
    id: "charge",
    question: "What would they charge me?",
    match: /\b(commission|fees?|charges?|costs?|percent(age)?|pricing|expensive)\b/gi,
    program: charge,
  },
  {
    id: "earn",
    question: "What could my home earn?",
    match: /\b(earn\w*|income|revenue|make|made|occupancy|profit\w*|returns?)\b/gi,
    program: earn,
  },
  {
    id: "care",
    question: "Who looks after my home?",
    match: /\b(clean\w*|repairs?|maint\w*|looks? after|inspect\w*|staff|contractors?|housekeep\w*)\b/gi,
    program: care,
  },
  {
    id: "damage",
    question: "What if a guest damages it?",
    match: /\b(damag\w*|deposit|part(y|ies)|nois[ey]\w*|insur\w*|break\w*|broken?|trash\w*)\b/gi,
    program: damage,
  },
];

export const NO_ANSWER = String.raw`
root = Col([Title("This prototype can't answer that yet", "lg"), Text("It only knows the four questions above. You can send yours to Bluewater instead.", "md"), Row([Button("Send this to Bluewater", @ToAssistant("use-typed"), "solid", "primary", "md")])], 5)
`;

/** The scripted answer a typed question is about, or null when none or several fit equally well. */
export function findAnswer(text: string): Answer | null {
  const scored = ANSWERS.map((answer) => ({
    answer,
    score: text.match(answer.match)?.length ?? 0,
  })).sort((a, b) => b.score - a.score);
  return scored[0].score > scored[1].score ? scored[0].answer : null;
}

/** Details in the question that the earnings answer can start from. */
export function detailsIn(text: string): Record<string, string> {
  const market = MARKETS.find((name) => text.toLowerCase().includes(name.toLowerCase()));
  const beds = Number(text.match(/(\d+)[\s-]*(bed|br\b)/i)?.[1]);
  return {
    ...(market && { $market: market }),
    ...(beds >= 1 && { $beds: beds >= 6 ? "6+" : String(beds) }),
  };
}
