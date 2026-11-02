import "./assets/css/main.css";
import { PiniaColada } from "@pinia/colada";
import { createPinia } from "pinia";
import { createApp } from "vue";

import router from "@/router";

import App from "@/App.vue";

// Root Vue application instance.
const app = createApp(App);
// Pinia store instance shared by the application.
const pinia = createPinia();

app.use(pinia);
app.use(PiniaColada);
app.use(router);
app.mount("#app");

if (import.meta.env.VITE_VAPID_PUBLIC_KEY && "serviceWorker" in navigator) {
	navigator.serviceWorker.register("/sw.js").catch(() => {
		// Push notifications stay unavailable; the rest of the app works
		// without them.
	});
}
