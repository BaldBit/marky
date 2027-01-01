# Keeping pages in OneDrive

Marky talks to OneDrive straight from the browser, without a server. Microsoft only allows that for apps that it knows, so whoever hosts Marky registers it once. Users do not have to do any of this. The ID that is in the code only works at https://baldbit.github.io/marky/ and on `http://localhost:5173/`. If you host Marky at another address, register your own.

## Register the app

1. Open [the Microsoft Entra admin center](https://entra.microsoft.com/) and sign in. A personal Microsoft account needs a directory first, or you see that it “does not exist in tenant”. A free [Azure account](https://azure.microsoft.com/free/) comes with one, and may ask for a card to check who you are. Then use [the Azure portal](https://portal.azure.com/).
2. Go to **App registrations** and choose **New registration**.
3. As the name, enter `Marky`. Users see it when they sign in, and their folder is called `Apps/Marky` after it.
4. Under **Supported account types**, choose the one for **personal Microsoft accounts only**.
5. Under **Redirect URI**, choose **Single-page application (SPA)** and enter the address of the app, with the slash at the end, such as `https://baldbit.github.io/marky/`. Choose **Register**.
6. To try it while developing, open **Authentication** and add `http://localhost:5173/` as another redirect URI of the same kind.
7. Copy the **Application (client) ID** from **Overview**.

There is no secret to create. The ID is not secret either: everyone who signs in can see it.

## Tell Marky

Replace the ID of `ONEDRIVE_CLIENT_ID` in `src/constants/index.ts`, or set the environment variable `VITE_ONEDRIVE_CLIENT_ID` when you build, for example in a file called `.env`. Leave the variable empty to not offer OneDrive:

```
VITE_ONEDRIVE_CLIENT_ID=the-id-you-copied
```

## Good to know

- Only personal Microsoft accounts work, not those of a school or company.
- Marky asks for `Files.ReadWrite.AppFolder`, which covers its own folder and nothing else in OneDrive.
- The sign-in is stored in the browser for the address of the app. Other apps on the same address, such as other projects of one GitHub user, could read it. Use a domain of its own if you do not trust all of them.
- The address is part of the registration. After moving the app, add the new one, and users sign in again there.
