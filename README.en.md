# ことばの庭 · Kotoba no Niwa

[简体中文](README.md) · **English**

Turn the Japanese you learned today into flashcards you can review tomorrow.

**[Try five sample cards](https://mdw771.github.io/kotoba-no-niwa/)** · **[Publish your own GitHub Pages site](docs/DEPLOY.en.md)** · [Connect Notion](docs/NOTION_SETUP.en.md) · [Give ChatGPT the card instructions](docs/AGENT_GUIDE.en.md)

> **The author’s site is for demos only.** Keep your Notion token and personal cards off the demo site. For everyday use, publish the app under your own GitHub account first.

Open the demo on your phone or computer. You can try it without signing up, installing anything, or connecting Notion. Tap **EN** in the top right to switch to English. The language switch changes the controls and leaves the cards as written. The sample cards have Chinese explanations. You can write your own in English.

<p align="center">
  <img src="docs/images/today.en.png" width="31%" alt="Today shows five new cards and a Start review button">
  <img src="docs/images/question.en.png" width="31%" alt="The front of a card shows 診察券 and a speaker button">
  <img src="docs/images/answer.en.png" width="31%" alt="The back shows the reading, Chinese definition, example sentence and four rating buttons">
</p>

## Try one card

Tap **Start review**. When you see 診察券, try to recall how to say it and what it means. Tap the speaker to hear the word. Then tap **Show answer**. It’s pronounced しんさつけん and means a patient registration card at a clinic or hospital.

| How did you do? | Tap |
| --- | --- |
| I drew a blank or got it wrong. | Again |
| I got it right after some effort. | Hard |
| I remembered it with a normal amount of effort. | Good |
| The answer came to me immediately. | Easy |

The time under each button tells you roughly when you’ll see the card again if you pick that rating. To look up a word without changing your review schedule, open **Library** and search by Japanese text, kana, or meaning.

## Study your own cards

You’ll need a GitHub account to publish your own site and a Notion account to store your cards and progress. You can write cards in Notion yourself or ask ChatGPT to help if it has permission to read and edit your table. **You can use the app without downloading this repository or writing any code.**

1. **Publish your own site.** Follow the [deployment guide](docs/DEPLOY.en.md) to copy the source, enable Pages, and run the publishing workflow. Bookmark the URL GitHub gives you. Your own site also starts in demo mode.
2. **Create a table.** Follow the [Notion setup guide](docs/NOTION_SETUP.en.md). You can copy the setup instructions into ChatGPT or create the table by hand. You can also use an existing Cards table with the same columns.
3. **Connect the app.** The guide shows where to find your Notion token and table ID. On your own site, enter them in **Settings → Connect Notion** and tap **Validate and sync**. The sample cards stay in demo mode.
4. **Add your first card.** To use ChatGPT, copy the [card instructions](docs/AGENT_GUIDE.en.md) into a private conversation or your project instructions. Fill in the location of your Cards table, then try this request.

> Make a vocabulary card for いつの間にか. Put just the Japanese expression on the front and the English meaning on the back. Include a natural Japanese example and an English translation. Check for duplicates before saving it to Cards.

Once ChatGPT confirms the save, tap **Sync now** in the app and look for いつの間にか in **Library**. After a few reviews, you can ask ChatGPT to tailor your next lesson to what you found difficult.

> Pick three cards I recently rated Again or Hard. Quiz me on them in new situations. Ask one question at a time and wait for my answer before explaining.

## Make it a daily habit

- **Add it to your iPhone.** Open **your own Pages URL** in Safari and tap **Share → Add to Home Screen**. Launch the app from its new icon before connecting Notion.
- **Set your pace.** The app shows cards due for review first, then up to 10 new cards each day by default. Go to **Settings → Preferences** to change **Daily new cards**. Set it to 0 to focus on cards you’ve already studied.
- **Review offline.** Once you’ve synced your cards, you can study without a connection. A pending review is saved on this device. When you’re back online, open the app and wait for the pending count to reach zero before switching devices.

## Keep your cards and token private

Your token gives the app access to your Notion table. Grant it access only to the dedicated card database. **Keep the token out of ChatGPT, GitHub, and screenshots.** By default, you’ll need to enter it again after closing the app. Selecting **Remember token on this device** stores it in plain text in your browser. Scripts on other pages under the same web origin may be able to read it.

Rate cards on one device at a time. Before changing phones or clearing browser data, sync your reviews and save a copy under **Settings → Export data**. Keep the file private because it contains your study history and cards.

[Connection help](docs/NOTION_SETUP.en.md#troubleshooting) · [Recover pending reviews](docs/TECHNICAL.en.md#export-and-recovery) · [Technical guide and deployment](docs/TECHNICAL.en.md)
