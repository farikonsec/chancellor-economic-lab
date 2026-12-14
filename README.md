# Chancellor

[Play the game](https://farikonsec.github.io/chancellor-economic-lab/)

Set the UK budget each quarter and face an election after five or ten years. To win, finish on target for growth, inflation, unemployment and public debt.

- **Play** opens the five-year First term mission. Use + and − for £5bn changes or select a picture to enter an exact figure. Open the mission picker for Free play or a tougher brief.
- **Budget** has the full tax and spending controls, funding options, debt ledger and sample budgets.
- **Forecast** compares the annual model with unchanged policy. It runs separately from the quarterly game.
- **History** lets you pick a different starting year. Changing the year resets your term.

The game runs entirely in the browser. Sound and local score saving are optional. Game progress lasts until you reload the page. The sources and model assumptions are available in Settings.

## Local development

Open `index.html` directly or run `python3 -m http.server 8000` and visit [localhost](http://localhost:8000). Run `node check.cjs` to test the models, funding and mission outcomes. No build step or API keys are required.

Fraunces and DM Sans are bundled under the SIL Open Font License. Their licences are in `assets/`.
