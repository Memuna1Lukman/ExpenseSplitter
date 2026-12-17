# ExpenseSplitter frontend

The frontend uses the backend's HTTP-only session cookie (`withCredentials` is enabled); it does not persist bearer tokens in `localStorage`.

Set `VITE_API_BASE_URL` for a local backend, then run:

```sh
npm ci
npm run dev
```

MoMo payments remain optional until the backend MoMo credentials and provider callbacks/status access are configured. Manual settlements work without those external credentials. Password-reset and OTP email flows report that email delivery is unavailable until an email provider is added.

---

This frontend uses React + Vite.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
