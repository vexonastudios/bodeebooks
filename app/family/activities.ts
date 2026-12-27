export type Destination = { key: string; name: string; url: string };
const hub = { key: "games", name: "Game Hub", url: "https://games.bodeebooks.com/" };
const fit = { key: "fit", name: "BodeeFit", url: "https://fit.bodeebooks.com/" };
const division = { key: "math", name: "Long division", url: "/family/?practice=1" };
const mathCoach = { key: "math", name: "Math Coach", url: "https://math.bodeebooks.com/" };
const mathTutor = { key: "tutor", name: "Math Tutor", url: "/family/?tutor=1" };
const books = { key: "books", name: "BodeeBooks", url: "/" };
const games = [
  { key: "family-paintball", name: "Family Paintball" },
  { key: "family-bikes", name: "Bodee Bikes" },
  { key: "tank-battle", name: "Tank Battle" },
].map(game => ({ ...game, url: "/play/" + game.key + "/?profiles=1" }));

// Only known app keys can select a return URL, including after Google sign-in.
export function entryPoint(from?: string) {
  const origin = [books, hub, fit, mathCoach, ...games].find(app => app.key === from) ?? hub;
  const destination = origin === books ? hub : origin === mathCoach ? division : origin;
  const redirect = origin === hub ? "/family/" : "/family/?from=" + origin.key;
  return { origin, destination, redirect };
}

export function activityChoices(destination: Destination, hasTutor: boolean) {
  const choices = [hub, fit, division, { key: "audiobooks", name: "Audiobooks", url: "/books/" }];
  if (games.includes(destination)) choices.unshift(destination);
  if (hasTutor) choices.push(mathTutor);
  return choices;
}

export function familyAccountUrl(pathname: string) {
  const path = pathname.replace(/\/$/, "");
  const current = games.find(game => "/play/" + game.key === path);
  return "/family/?from=" + (current ?? books).key;
}
