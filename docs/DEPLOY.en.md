# Publish Kotoba no Niwa on your own GitHub Pages site

[简体中文](DEPLOY.md) · **English**

[Back to the user guide](../README.en.md) · [Next, connect Notion](NOTION_SETUP.en.md)

[The author’s demo](https://mdw771.github.io/kotoba-no-niwa/) is for trying the sample cards only. **Never enter your Notion token on the demo site.** For personal use, publish a copy under your own GitHub account. You can do all of this in a browser without installing any developer tools.

You’ll need a GitHub account. This guide uses a public repository, which works with GitHub Free. Anyone can open the website and see the repository files. Keep the repository for app files only. **Keep your cards, exports and token out of GitHub, including GitHub Secrets.**

## 1. Copy the source repository

1. Sign in to GitHub and open the [kotoba-no-niwa-app source repository](https://github.com/mdw771/kotoba-no-niwa-app).
2. Click **Fork** in the top right. This gives you a copy under your account. Choose the repository ending in `-app`. The demo repository only contains the finished website and lacks the publishing workflow.
3. Select your account under **Owner**, keep the name `kotoba-no-niwa-app`, and click **Create fork**.
4. Check the top left of the new repository. You should see **your GitHub username** before the repository name. Use this copy for all the remaining steps.

## 2. Enable Pages

In your repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**. The repository already includes a workflow, so you can skip the templates.

## 3. Publish the app

1. Open **Actions** in your fork. If GitHub has disabled workflows, review the [workflow file](../.github/workflows/pages.yml) and enable workflows once you trust the code.
2. Select **Deploy to my GitHub Pages** in the left sidebar and click **Run workflow**. Keep the `main` branch selected and click **Run workflow** again.
3. Open the new run. When both build and deploy show green checks, click **Open your site** in the run summary. You can also find the address under **Settings → Pages**.

For example, if your username is `sakura`, the default address will look like `https://sakura.github.io/kotoba-no-niwa-app/`. **Bookmark the URL GitHub gives you.**

## 4. Check the address before connecting Notion

Your site starts with the same five sample cards as the demo. Check the address bar to tell them apart. If it shows `mdw771.github.io/kotoba-no-niwa/`, you’re on the author’s demo site. Open your own link from **Settings → Pages** in your fork.

On iPhone, open your URL in Safari and tap **Share → Add to Home Screen**. Launch the app from that icon, then follow the [Notion setup guide](NOTION_SETUP.en.md). Publishing the app requires no access to Notion.

## Updates and troubleshooting

- **How do I update?** Review the changes in your fork under **Sync fork**. If you’re happy with them, select **Update branch**, then repeat step 3. Syncing code doesn’t publish it automatically. Check for conflicts first if you’ve customized the app.
- **Can’t find Run workflow?** Check that you’re in your own copy of the source repository, that Actions is enabled, and that you’ve selected the workflow in the sidebar.
- **Build or deployment failed?** Check step 2, then open the failed step in Actions. If the message mentions the author’s repository, switch to your fork. Your organization’s administrator may need to allow Actions or Pages.
- **Changing URLs?** Local data can be separate across sites. Sync and export your data on your previous personal site before reconnecting the same Notion data source on the new one. If you entered a token on the author’s demo site by mistake, rotate it in Notion and forget the old connection.

[GitHub’s guide to forks](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/fork-a-repo) · [Configure Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Run a workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [Sync a fork](https://docs.github.com/en/pull-requests/how-tos/work-with-forks/syncing-a-fork)
