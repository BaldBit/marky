// Gives the window the color of the chosen theme until the app has loaded. The app saves it in src/App.tsx.
// It is a file of its own, because the content security policy does not allow scripts in the page.
try {
  const color = localStorage.getItem('frameColor');
  if (color) document.documentElement.style.setProperty('--frame-color', color);
} catch {
  // Without storage it stays the usual color.
}
