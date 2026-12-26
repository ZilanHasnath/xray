# X-Ray Window

A browser app that tracks your face and hands and reveals an anatomical 3D skull and hand skeleton inside windows you draw by pinching.

## Run locally

    python3 -m http.server 8000

Open http://localhost:8000. Camera access needs `localhost` or HTTPS.

## Deploy on Render

1. Push this folder to a GitHub repository.
2. In Render, choose **New > Static Site** and select the repository.
3. Leave **Build Command** empty and set **Publish Directory** to `.`
4. Create the site.

## Controls

- Pinch thumb and index finger, move, then release to create a window.
- Dragging with a mouse or finger does the same.
- Up to three windows are kept. **Clear** removes them.

## Credits

See NOTICE.md. The anatomy models are CC BY-SA: keep the credit on the page if you host this.
All libraries and models are included, so no CDN is needed.
