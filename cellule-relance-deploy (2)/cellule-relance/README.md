# 🚖 Cellule de Relance & Suivi Flotte — Yango

Application de gestion et relance des chauffeurs inactifs.

---

## 🚀 Déploiement rapide (3 méthodes)

---

### ✅ MÉTHODE 1 — Netlify (Recommandé, sans terminal)

1. Allez sur **https://netlify.com** → Créez un compte gratuit
2. Sur le tableau de bord, cliquez **"Add new site" → "Deploy manually"**
3. **Installez d'abord les dépendances** (une seule fois) :
   ```
   npm install
   npm run build
   ```
4. Glissez-déposez le dossier **`build/`** sur la page Netlify
5. ✅ Votre URL est prête en 30 secondes !

---

### ✅ MÉTHODE 2 — Vercel (Terminal requis)

```bash
# 1. Installer les dépendances
npm install

# 2. Installer Vercel CLI
npm install -g vercel

# 3. Se connecter (crée un compte gratuit)
vercel login

# 4. Déployer
vercel --prod
```

Vercel vous donne une URL comme : `https://cellule-relance.vercel.app`

---

### ✅ MÉTHODE 3 — Hébergement local (réseau interne)

```bash
npm install
npm run build
npx serve -s build -l 3000
```

Accès sur : `http://localhost:3000`
Accessible sur tout le réseau Wi-Fi : `http://[votre-IP]:3000`

---

## 💻 Développement local

```bash
npm install
npm start
```

Ouvre automatiquement sur `http://localhost:3000`

---

## 📋 Fonctionnalités

- 📊 Tableau de bord avec zones Rouge / Orange / Nouveau / Actif
- 📋 Liste filtrée des chauffeurs avec filtres d'inactivité
- 📞 Suivi des appels avec nom de l'agent et résultat
- 💬 WhatsApp avec messages pré-rédigés par zone
- 💾 Sauvegarde automatique (localStorage) — données persistantes
- 🗂 Historique des importations CSV avec comparaison
- 📈 KPI du soir avec rapport copiable

---

## 📂 Import CSV

Format attendu : export CSV Yango avec séparateur `;`

Colonnes utilisées :
- `Nom complet`, `Numéro de téléphone`, `Solde`, `Limite`
- `Date de la dernière commande`, `Commandes terminées`
- `Employé responsable`, `Commentaire`, `Zone`, `Véhicule`
