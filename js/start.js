try {
  MidnightApp(document.getElementById('midnight-vii'));
} catch (error) {
  console.error(error);
  document.getElementById('midnight-vii').classList.add('city-unavailable');
}
