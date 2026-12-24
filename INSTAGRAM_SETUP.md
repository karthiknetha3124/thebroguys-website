# Instagram Reels integration — setup

This integration uses Meta's **Instagram API with Instagram Login** and the existing The Broguys admin API gateway. It does not use the Instagram password and does not require a Facebook Page to be linked.

## 1. Create and configure the Meta app

1. Visit https://developers.facebook.com/apps/ and create a Business app.
2. Add the Instagram API product/use case and select **Instagram API with Instagram Login**.
3. Open Instagram > API setup with Instagram Login > Business Login settings.
4. Add this exact OAuth redirect URI:

   `https://www.thebroguys.in/api/admin/instagram/callback`

5. Request these read-only permissions:
   - `instagram_business_basic`
   - `instagram_business_manage_insights`
6. Add the Instagram account owner as an app administrator/developer/tester while the app is in Development mode. The Instagram account must be a Business or Creator account.

For this single-account internal integration, Standard Access is the intended starting point. Advanced Access/App Review is needed if the app is later used to access accounts the app owner does not own or manage.

## 2. Add Vercel environment variables

In Vercel > thebroguys-website > Settings > Environment Variables, add the following to Production only for the first connection. The registered callback is the production domain; do not connect from a Preview URL unless you also register that Preview callback separately in Meta:

- `INSTAGRAM_APP_ID` — the Instagram App ID shown in the Instagram Login setup (not necessarily the general Meta App ID).
- `INSTAGRAM_APP_SECRET` — the Instagram App Secret. Keep it server-side only.
- `INSTAGRAM_REDIRECT_URI` — `https://www.thebroguys.in/api/admin/instagram/callback`
- `INSTAGRAM_TOKEN_ENCRYPTION_KEY` — generate a unique 32-byte key locally with `openssl rand -hex 32`; enter the 64-character output directly into Vercel. Do not commit it or paste it into chat.
- Optional: `INSTAGRAM_GRAPH_VERSION` — defaults to `v27.0`.

Do not add any of these values to HTML, client-side JavaScript, GitHub, or this document. Do not send the App Secret or encryption key in chat.

## 3. Connect the account

After the deployment is live, sign in to https://www.thebroguys.in/admin/ and open **Instagram Reels**. Select **Connect Instagram**, sign in through Instagram's official consent screen, and approve the requested read-only permissions.

The OAuth token is encrypted using AES-256-GCM before it is stored in the existing Neon database. The token is refreshed server-side when it approaches expiry. The Reels page retrieves the latest media URLs directly from Meta when it loads; media URLs are not persisted in the database.

## 4. What the first version does

- Lists published Reels with video playback, captions, publication dates, likes and comments.
- Links back to each original Instagram post.
- Supports cursor-based pagination.
- Keeps the access token out of the browser and encrypts it at rest.
- Uses the existing `/api` gateway to avoid adding another Vercel serverless function.

Insights metrics such as reach, views, saves, shares and average watch time can be added after the initial connection is verified against the account's available metrics.

## 5. Notes

- The integration is read-only; it does not publish, edit, delete, message or comment.
- The Meta app must remain in Development mode for this private, single-account setup unless you later need external accounts to connect.
- Disconnecting from the Reels page deletes the stored token and cached media metadata. It does not revoke the app's permission in Instagram; remove the app from Instagram's connected apps if you want to revoke access there too.
