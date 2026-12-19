# Connect your own cards to Kotoba no Niwa

[简体中文](NOTION_SETUP.md) · **English**

[Back to the user guide](../README.en.md) · [Publish your own site](DEPLOY.en.md)

> **[Publish the app on your own GitHub Pages site](DEPLOY.en.md) first.** The author’s site is for demos only. Enter your token only on your own site. Keep it out of the demo and GitHub.

It’s easiest to set up Notion on a computer. If you plan to study from your iPhone Home Screen, do the last step in the app you installed there.

You’ll need two things. The **ID** tells the app which table holds your cards. The **token** lets it read the cards and save your progress. ChatGPT and the review app connect to Notion separately. The app needs its own token even if ChatGPT can already make your table.

## Step 1. Set up the Cards table

Already have a matching table? [Skip to step 2](#step-2-copy-the-table-id).

Create a blank page in Notion called “ことばの庭” just for your Japanese cards. If ChatGPT can create databases in your Notion workspace, send it the page link and the instructions below. **Leave your token out of the conversation.**

```text
Use your existing Notion connection to find the Cards database under the
ことばの庭 page I specify. If it’s missing, create it under this page only.
If it exists, check the columns and options first. Report any incompatibilities
before making changes. Never delete or overwrite existing data.
Each row holds one card. Use these exact names, types, and options,
including spaces and capitalization.

Name             title
Key              rich_text
Type             select        Vocabulary | Grammar | Contrast | Mistake
Front            rich_text
Back             rich_text
Reading          rich_text
Explanation      rich_text
Example          rich_text
Translation      rich_text
Error Note       rich_text
Tags             multi_select
JLPT             select        N5 | N4 | N3 | N2 | N1 | Unclassified
Source Date      date
Status           select        Active | Suspended
Added            created_time
Next Review      date
Last Reviewed    date
Last Rating      select        Again | Hard | Good | Easy
Review Count     number
Lapses           number
SRS State        rich_text
Review Revision  number
Last Review ID   rich_text

Leave the table empty. Do not add examples or ratings. Verify the result,
give me the database ID and the Cards data source ID separately, and tell me
which steps you could not complete or verify.
```

<details>
<summary>Prefer to create the table yourself? See how to choose each property type.</summary>

Create a new table database on the blank page. In the list above, the first column gives the property name, the second gives the type, and the last lists the choices separated by vertical bars. Create all 23 properties.

| Type in the list | What to choose in Notion |
| --- | --- |
| title | Rename the default title column to Name |
| rich_text | Text |
| select | Select. Use this for Status too, even if Notion offers a separate Status type. |
| multi_select | Multi-select |
| date | Date |
| created_time | Created time, filled in automatically by Notion |
| number | Number |

You can hide the last eight columns in your everyday view. The app fills in everything from Next Review through Last Review ID.

</details>

## Step 2. Copy the table ID

If ChatGPT gave you the **Cards data source ID**, copy it. You can also find it in Notion.

1. Open **Cards** and click the settings menu at the top right of the table.
2. Select **Manage data sources** and click **···** next to Cards.
3. Click **Copy data source ID**. [See Notion’s illustrated guide](https://developers.notion.com/reference/retrieve-a-data-source#finding-a-data-source-id).

A **database ID** works too. Select the matching ID type in the app. Each ID contains 32 letters and digits, sometimes separated by hyphens. Paste only the ID. Common mix-ups include the full URL, the parent page ID, and the view ID after `?v=`.

## Step 3. Give the app access to Cards

1. Sign in to the Notion workspace that contains Cards. Open [Notion’s connections page](https://app.notion.com/developers/connections) and select **New connection**.
2. Give it a recognizable name such as “Japanese review”. Choose **API token** to create an internal connection. If you lack permission, ask the workspace owner.
3. In **Configuration**, keep only **Read content** and **Update content**. The app can review existing cards without inserting content or reading user information.
4. Open **Content access → Edit access** and select only the Cards database. If you can only select its parent page, check that it contains only study material. Child pages inherit access.
5. Copy the **API token** from the connection settings. This is the **Internal integration token** in the app. Paste it only into your own trusted site.

If the labels differ, see [Notion’s guide to internal connections](https://developers.notion.com/guides/connections-and-tokens/internal-connections). You can also open Cards and add the connection under **··· → Connections → Add connection**.

## Step 4. Validate and sync

Open **your own site** using the address GitHub gave you after deployment. Check that the address belongs to your account or domain, then open **Settings → Connect Notion**.

1. Paste the token. Leave **Remember token on this device** unchecked for your first test.
2. Select **Data source ID** or **Database ID** and paste the corresponding ID from step 2.
3. Tap **Validate and sync**. If the app lists several data sources, select Cards. You’ll return to **Today** when the connection succeeds.

**Connected but no cards?** An empty table gives you an empty library. Add a row to Cards in Notion and fill in just these five fields. Skip this example if you already have the same card.

| Property | Value |
| --- | --- |
| Name | いつの間にか |
| Key | vocabulary:いつの間にか:meaning |
| Type | Vocabulary |
| Front | いつの間にか |
| Back | before I knew it |

Tap **Sync now** and search for the word in **Library**. You can also [ask ChatGPT to write cards](AGENT_GUIDE.en.md). Rate a card in the app and let it sync. In Notion, Review Count should increase and Next Review should show when the card is due.

## Troubleshooting

| What happened? | What to try |
| --- | --- |
| The app can’t find the table. | Check the ID type and confirm that you shared Cards with this connection in step 3. |
| I can read cards but reviews stay pending. | Check the Update content permission, network and token. Keep local records, reconnect and sync. |
| The app reports a property error. | Check spelling, spaces, capitalization and options. Make sure Status uses Select. |
| Cards appear in Library but not Today. | Check due dates, the daily new card limit, suspended cards and card errors. |
| The app asks for my token again. | By default it keeps the token for the current session only. Enter it again. If it leaked, rotate it immediately in Notion and close all app tabs. |
| I want to disconnect. | Tap **Forget connection, keep cards**. Cards and pending reviews remain on this device, which matters on shared devices. |
| The app reports a sync conflict. | Export first, update the app and tap **Sync now**. The app clears conflicts for verified, already saved reviews. Compare both versions if a conflict remains. Choose **Discard local changes** only if you want to keep the Notion version. See [recovery instructions](TECHNICAL.en.md#export-and-recovery). |

If your workspace has a quota, check [Notion’s workspace limits](https://developers.notion.com/reference/workspace-block-limits). Each rating updates an existing card. The app never buys services on your behalf.
