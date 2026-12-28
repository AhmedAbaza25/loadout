# Privacy

The Requeue app, called Loadout until version 0.3.17, has no account, no server of its own and no analytics. Your library, hours, notes and ratings are kept on your PC, and we never receive them.

## What it sends
To show covers, prices, achievements and guides, Requeue asks stores and public sites about games. As with any website, they see your IP address and what was asked for: the name or number of a game, and for prices your country.

- **Games, covers, prices, guides:** Steam, Epic, GOG, Xbox and Microsoft, itch.io, CheapShark, IsThereAnyDeal (only with your own key), SteamSpy, GamerPower, GOGDB, Wikidata, Wikipedia, PCGamingWiki, Arqade (Stack Exchange).
- **Updates, the list of save places and pictures of old games:** GitHub. Settings, Updates turns updates off.
- **Currency:** open.er-api.com, for the rate of the day.

[How Requeue is built](app.md#pages-it-reads) lists the addresses.

## When you sign in to a store
You sign in on the store's own page, and Requeue never sees your password. It then asks that store for your games, hours and achievements. What keeps you signed in is stored in Windows Credential Manager. Turning the launcher off in Settings signs you out.

One thing is changed online: your Steam wishlist, when you change it in Requeue. A switch on the Wishlist page turns that off.

## What stays on your PC
Requeue reads the launchers' files, the folders you add, saves, and which programs are running, to find games and count play time. None of that is sent, apart from the names of games as above. If you use Requeue on two PCs, they share your library through a folder that you choose, such as one in OneDrive, and never through a server of ours. A report from Settings, Your data is a file that you read and send yourself.

## The website
The website, [requeue-game.vercel.app](https://requeue-game.vercel.app), counts visits and presses on its Download button with Vercel Web Analytics. It uses no cookies. For each visit or press Vercel keeps the time, the page, the site the visitor came from, an approximate place (country, region and city), and the device, system and browser. It does not tie them to a person or an IP address. [Vercel's page](https://vercel.com/docs/analytics/privacy-policy) says more.

## Other sites
Each site that Requeue asks has its own privacy policy, which covers what it does with a request.
