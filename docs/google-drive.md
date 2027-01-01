# Keeping pages in Google Drive

Marky talks to Google Drive straight from the browser, without a server. Google only allows that for apps that it knows, so whoever hosts Marky registers it once. Users do not have to do any of this. Until it is done, Marky does not offer Google Drive, and says so in its settings while you develop.

## Register the app

1. Open [the Google Cloud console](https://console.cloud.google.com/), sign in, and create a project called `Marky`.
2. Search for **Google Drive API**, open it and choose **Enable**.
3. Open **Google Auth Platform** and choose **Get started**. Enter `Marky` as the name of the app and your address for support, and choose **External** as the audience.
4. Under **Data Access**, add the scope `https://www.googleapis.com/auth/drive.file`. Add no other, as most others need a long review by Google.
5. Under **Clients**, create a client of the type **Web application**. Add these under **Authorized redirect URIs**, with the slash at the end, and leave **Authorized JavaScript origins** empty:
   - the address of the app, such as `https://baldbit.github.io/marky/`
   - `http://localhost:5173/`, to try it while developing
6. Copy the **Client ID**, which ends with `.apps.googleusercontent.com`. Google also shows a client secret. Marky does not use it, so do not put it anywhere.
7. Under **Branding**, enter the address of the page about the app, such as `https://baldbit.github.io/marky/welcome/`, and of its privacy policy, such as `https://baldbit.github.io/marky/welcome/privacy.html`. Both have to be online. Leave out the logo, as that can start a review by Google.
8. Under **Audience**, choose **Publish app**. Before that, only people that you add as test users can sign in, and Google asks them to allow Marky again every seven days.

Changes can take from minutes to a few hours before Google uses them.

## Tell Marky

- To try it on your computer, add this to a file called `.env`, and start the development server again:

  ```
  VITE_GOOGLE_CLIENT_ID=the-id-you-copied
  ```

- To publish it, put the ID between the quotes of `GOOGLE_CLIENT_ID` in `src/constants/index.ts`. It is not secret: everyone who signs in can see it.

## Good to know

- **Access lasts an hour.** Google gives longer access only to apps with a server of their own. Marky renews it by itself when it is opened. If it ends while someone is working, they choose **Reconnect**, and their changes are saved on the device until then.
- Marky signs in with what Google calls the implicit flow. Google still supports it, but recommends ways that need a server, or a window of theirs with a click every hour. If Google ends it, `src/utils/googleDriveAuth.ts` is the only file that has to change.
- Marky asks for `drive.file`, which covers the files that it made and nothing else in Google Drive. They are in the folder `Marky`, which can be moved or renamed.
- The access is stored in the browser for the address of the app. Other apps on the same address, such as other projects of one GitHub user, could read it. Use a domain of its own if you do not trust all of them.
