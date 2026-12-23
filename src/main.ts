import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import './styles/global.css'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import { useUIStore } from './stores/ui'

const app = createApp(App)

const pinia = createPinia()

app.use(pinia)
// Restore the language the user chose before mounting, so the first render is already in it.
useUIStore(pinia).loadLanguage()
app.use(i18n)
app.use(router)
app.use(ElementPlus)

app.mount('#app')
;(window as any).__PINIA__ = pinia
