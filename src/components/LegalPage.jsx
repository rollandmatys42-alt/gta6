import SiteFrame from "@/components/SiteFrame";
import {useLocale} from "@/lib/i18n";
import {Link} from "@tanstack/react-router";
import "@/styles/vicehub-legal.css";
const pages={
  "legal-notice": {
    "en": [
      "Legal notice",
      [
        "Website operator",
        "VICEHUB is a trading name and platform operated by DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk."
      ],
      [
        "Hosting and technical services",
        "The application is hosted on Base44. Private media may be held on Google Drive or other configured storage providers; Stripe is the proposed payment provider. Service availability and providers may change."
      ],
      [
        "Independence",
        "VICEHUB is independent and is not affiliated with, sponsored, approved or endorsed by Rockstar Games, Take-Two Interactive, TikTok or Meta. All third-party names, trademarks and images belong to their respective owners."
      ]
    ],
    "fr": [
      "Mentions légales",
      [
        "Éditeur",
        "VICEHUB est le nom commercial et la plateforme exploitée par DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk."
      ],
      [
        "Hébergement",
        "Application hébergée sur Base44. Les fichiers privés peuvent être stockés sur Google Drive ou d'autres prestataires configurés. Stripe est le prestataire de paiement envisagé."
      ],
      [
        "Indépendance",
        "VICEHUB est indépendant et n'est ni affilié, ni approuvé, ni sponsorisé par Rockstar Games, Take-Two Interactive, TikTok ou Meta. Les marques et contenus tiers restent la propriété de leurs titulaires."
      ]
    ]
  },
  "terms": {
    "en": [
      "Terms of use",
      [
        "Scope and account",
        "These terms govern the relationship between you and DROPEAT LTD, trading as VICEHUB. These terms govern browsing, accounts, community features and access to digital content. Paid subscriptions are governed additionally by the Terms of Sale. Provide accurate information, protect your login and do not share accounts. Paid subscriptions and cash referral participation require legal capacity to contract; minors must not purchase or participate in cash payouts without the necessary lawful authorisation."
      ],
      [
        "Acceptable use",
        "Do not infringe copyright, impersonate others, harass, upload illegal or harmful content, distribute malware, manipulate reviews or referral rewards, scrape at scale, bypass quotas or security, or resell library assets. Ordinary authorised use and lawful rights remain unaffected."
      ],
      [
        "Content and licences",
        "Each item is subject to its stated licence and third-party rights. Access, payment and download do not transfer ownership or automatically confer a right to monetise or redistribute. Do not republish unmodified clips or reuse content without the necessary rights, including music, footage and likeness rights. The platform may remove or restrict material where rights are disputed."
      ],
      [
        "Community and reviews",
        "Submit truthful first-hand reviews. We moderate unlawful, abusive, spam and irrelevant material without suppressing genuine negative feedback because of its rating. Users retain rights in their submissions and grant a limited licence to display and moderate them for the service. Reports may be sent through Contact."
      ],
      [
        "Security and availability",
        "Protected previews are distinct from originals. Authorised downloads are subject to account quotas. Reasonable security controls and maintenance may affect availability. We may proportionately restrict abuse, explain material decisions and provide an opportunity to contest where appropriate."
      ],
      [
        "Liability and disputes",
        "Nothing excludes liability that cannot lawfully be excluded, including fraud, death or personal injury caused by negligence, or mandatory consumer rights. No earnings or audience growth are guaranteed. English law applies subject to mandatory protections and courts available in the consumer’s habitual residence. Contact support first; statutory remedies remain available."
      ]
    ],
    "fr": [
      "Conditions générales d’utilisation (CGU)",
      [
        "Champ et compte",
        "Les présentes CGU régissent les relations entre vous et DROPEAT LTD, exploitant VICEHUB. Les CGU régissent la navigation, les comptes, la communauté et l'accès aux contenus. Les abonnements sont également soumis aux CGV. Fournis des informations exactes, protège tes identifiants et ne partage pas ton compte. Les achats et versements de commissions nécessitent la capacité juridique requise ; les mineurs ne doivent pas y participer sans autorisation légalement nécessaire."
      ],
      [
        "Utilisation autorisée",
        "Sont interdits les atteintes aux droits, l'usurpation, le harcèlement, les contenus illicites, les logiciels malveillants, les faux avis, la fraude au parrainage, l'extraction automatisée abusive, le contournement des quotas ou protections et la revente des fichiers. Les usages et droits légaux restent préservés."
      ],
      [
        "Licences",
        "Chaque vidéo est soumise à sa licence et aux droits des tiers. L'accès, le paiement ou le téléchargement ne transfèrent pas la propriété et ne garantissent pas un droit de monétisation. Ne republie pas les clips bruts ni les contenus dont tu ne détiens pas les droits nécessaires, notamment musique, images et voix. Les contenus contestés peuvent être retirés."
      ],
      [
        "Communauté et avis",
        "Les avis doivent refléter une expérience réelle. La modération écarte les contenus illicites, abusifs, non pertinents ou frauduleux, sans supprimer les avis négatifs du seul fait de leur note. L'auteur conserve ses droits et autorise l'affichage et la modération nécessaires au service."
      ],
      [
        "Sécurité",
        "Les aperçus sont distincts des originaux. Les téléchargements autorisés respectent les quotas. Des restrictions proportionnées peuvent s'appliquer en cas d'abus ; une contestation est possible auprès du support."
      ],
      [
        "Responsabilité et litiges",
        "Aucune clause n'exclut les responsabilités légalement incompressibles ou les droits impératifs des consommateurs. Aucune promesse de revenus ou d'audience. Le droit anglais s'applique sous réserve des protections et juridictions impératives du pays de résidence habituelle du consommateur."
      ]
    ]
  },
  "sales-terms": {
    "en": [
      "Terms of sale and subscriptions",
      [
        "Seller and eligibility",
        "The seller and contracting party is DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk. These terms govern paid VICEHUB subscriptions. Consumer rights apply where you act outside your trade or profession. Live payments require verified tax treatment and operational payment and cancellation flows."
      ],
      [
        "Offers and price",
        "Free: 3 discovery videos per UTC calendar month, no card required. Starter: £9.99/month, 15 + 5 videos. Creator Pro: £19.99/month, 150 + 50 videos. Elite: £34.99/month, 400 + 200 videos. Prices are GBP; the binding total, applicable taxes and recurring payment are shown before payment. No individual clip charge within the allowance. Unused downloads do not roll over. Packs count per constituent video."
      ],
      [
        "Order and renewal",
        "A paid order requires explicit acceptance and confirmation of the payment obligation. Monthly subscriptions renew automatically at the price disclosed at checkout until cancelled. Payment is handled by Stripe when enabled; a payment confirmation and contract information must be supplied on a durable medium. No loyalty price ladder. Referral discount applies only to eligible first invoices under the referral terms."
      ],
      [
        "Delivery and technical requirements",
        "Access follows confirmed payment and account activation. A supported browser, internet access and sufficient device storage are required. Original files are typically MP4; the item page states available formats and usage rights. Preview quality may differ. Catalogue contents may change for licensing and legal reasons; statutory conformity remedies apply."
      ],
      [
        "Cancellation and withdrawal",
        "Cancel renewal through My Membership or contact support if the portal is unavailable. Cancellation stops future renewals and normally leaves access until the end of the paid period, without affecting statutory withdrawal rights. Consumers generally have 14 days from contract conclusion to withdraw. Any digital-content exception requires the legally applicable prior express consent, acknowledgement and confirmation. VICEHUB does not presume waiver from a download or account registration. See Refunds for the withdrawal procedure and statutory remedies."
      ],
      [
        "Changes and complaints",
        "Material price changes are communicated in advance and do not bind customers retroactively. Consumers can cancel before a higher charge. If digital content is defective or not supplied, remedies include correction, price reduction or refund as applicable. Mandatory rights in the country of residence prevail."
      ]
    ],
    "fr": [
      "Conditions générales de vente (CGV)",
      [
        "Vendeur et clientèle",
        "Le vendeur et cocontractant est DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk. Les présentes CGV régissent les abonnements payants VICEHUB. Les droits des consommateurs s’appliquent aux achats hors activité professionnelle. L’ouverture des paiements réels suppose la validation du traitement fiscal et des parcours de paiement et de résiliation."
      ],
      [
        "Offres et prix",
        "Free : 3 vidéos découverte par mois civil UTC, sans carte bancaire. Starter : 9,99 £/mois, 15 + 5 vidéos. Creator Pro : 19,99 £/mois, 150 + 50 vidéos. Elite : 34,99 £/mois, 400 + 200 vidéos. Le total, les taxes applicables et le prix récurrent sont indiqués avant paiement. Pas de facturation unitaire dans le quota. Quotas non cumulables ; un pack consomme une unité par vidéo."
      ],
      [
        "Commande et renouvellement",
        "La commande payante exige une acceptation explicite et la confirmation de l'obligation de paiement. Les abonnements se renouvellent mensuellement jusqu'à résiliation, au prix indiqué lors de la commande. Stripe traite les paiements lorsqu'il est activé. Une confirmation et les informations contractuelles doivent être transmises sur support durable. Pas de tarif dégressif. Le parrainage est soumis à ses conditions spécifiques."
      ],
      [
        "Fourniture numérique",
        "Accès après confirmation du paiement et activation. Navigateur compatible, connexion internet et stockage suffisant nécessaires. Les formats et droits sont précisés par produit. La qualité de l'aperçu peut différer. La disponibilité peut évoluer en fonction des licences ; les garanties légales de conformité restent applicables."
      ],
      [
        "Résiliation et rétractation",
        "Résilie le renouvellement depuis Mon abonnement ou contacte le support si le portail est indisponible. La résiliation bloque les renouvellements futurs et laisse normalement l'accès jusqu'à la fin de la période payée. Les consommateurs disposent généralement de 14 jours à compter de la conclusion du contrat pour se rétracter. Toute exception pour un contenu numérique exige le consentement exprès préalable, la reconnaissance et la confirmation légalement requises. Aucun renoncement n'est présumé par un téléchargement ou une inscription. Voir Remboursements."
      ],
      [
        "Modification et litiges",
        "Les changements substantiels de prix sont annoncés à l'avance, sans effet rétroactif ; le client peut résilier avant le nouveau prélèvement. Les défauts de conformité et absences de fourniture ouvrent les recours légaux, dont correction, réduction du prix ou remboursement selon le cas. Les règles impératives du pays de résidence prévalent."
      ]
    ]
  },
  "refunds": {
    "en": [
      "Cancellation, withdrawal and refunds",
      [
        "Cancel renewal",
        "Go to My Membership and use the billing portal to cancel. If unavailable, contact contact@dropeat.co.uk with your account email and request. No retention offer is required. Cancellation and statutory withdrawal are distinct."
      ],
      [
        "14-day withdrawal",
        "Consumers may ordinarily withdraw within 14 days after entering a distance contract. Send a clear statement by email to contact@dropeat.co.uk or post to the address in Legal notice. You need not give a reason. Where applicable, we refund within 14 days after receiving your withdrawal, using the original payment method unless otherwise agreed. No automatic waiver is presumed."
      ],
      [
        "Model withdrawal notice",
        "To DROPEAT LTD, 71–75 Shelton Street, London WC2H 9JQ, UK; contact@dropeat.co.uk. I hereby give notice that I withdraw from my contract for the following service: [plan]. Ordered on: [date]. Name: [name]. Address: [address]. Account email: [email]. Date: [date]. Signature only if sent on paper."
      ],
      [
        "Defective digital content",
        "If content is not supplied, defective or not as described, contact us. The Consumer Rights Act 2015 and mandatory EU/local consumer law may entitle you to repair, replacement, price reduction, termination or refund. This policy never limits mandatory statutory remedies."
      ]
    ],
    "fr": [
      "Résiliation, rétractation et remboursements",
      [
        "Résilier",
        "Depuis Mon abonnement, utilise le portail de facturation. En cas d'indisponibilité, écris à contact@dropeat.co.uk avec l'adresse du compte. Aucun passage par une offre de rétention n'est obligatoire. La résiliation du renouvellement est distincte de la rétractation."
      ],
      [
        "Rétractation",
        "Le consommateur dispose généralement de 14 jours après la conclusion du contrat à distance. Adresse une déclaration claire à contact@dropeat.co.uk ou au siège des mentions légales, sans justification. Lorsqu'il est dû, le remboursement intervient sous 14 jours à compter de la notification, via le moyen de paiement initial sauf accord contraire. Aucun renoncement automatique."
      ],
      [
        "Formulaire type",
        "À DROPEAT LTD, 71–75 Shelton Street, London WC2H 9JQ, Royaume-Uni ; contact@dropeat.co.uk. Je vous notifie ma rétractation du contrat relatif au service suivant : [offre]. Commandé le : [date]. Nom : [nom]. Adresse : [adresse]. Email du compte : [email]. Date : [date]. Signature uniquement sur papier."
      ],
      [
        "Défaut de conformité",
        "En cas de contenu non fourni, défectueux ou non conforme à la description, contacte le support. Les garanties légales britanniques, européennes et nationales peuvent ouvrir droit à correction, remplacement, réduction du prix, résolution ou remboursement. Aucun droit impératif n'est limité."
      ]
    ]
  },
  "privacy": {
    "en": [
      "Privacy notice",
      [
        "Controller and contact",
        "The controller for the processing of personal data described in this notice is DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk. Processor agreements and international transfer safeguards require ongoing review."
      ],
      [
        "Information and purposes",
        "Account identifiers, email, display name, login and preferences: account administration and service delivery (contract). Membership, invoice, payment references and referral attribution: billing, commissions and accounting (contract and legal obligations). Download logs, hashed media session identifiers, rate limits and security events: protect content, prevent fraud and resolve disputes (legitimate interests). Reviews and community submissions: display and moderate requested features (contract/legitimate interests). Support and rights requests: respond and comply with law. Optional analytics or marketing only where the applicable legal basis and consent requirements are met."
      ],
      [
        "Recipients and transfers",
        "Base44 provides application hosting and authentication; Google Drive and configured storage providers hold files; Stripe processes payments and may independently verify identity for payouts; social login and embedded services may receive data when used. Providers may operate outside the UK/EEA. Where required, transfers must rely on adequacy or appropriate contractual safeguards and assessments. Contact us for details."
      ],
      [
        "Retention",
        "Account data is retained while needed to provide the service and resolve legitimate disputes; statutory financial records are retained for the legally required period. Security records and referral history are retained only as necessary for security, commissions, dispute and legal purposes. Operational retention periods and deletion schedules require a live data audit; no promise of automatic deletion is made."
      ],
      [
        "Your rights",
        "Subject to conditions, you may request access, rectification, erasure, restriction, portability, object to processing (including direct marketing), withdraw consent and challenge applicable automated decisions. Email the contact above. We aim to respond within statutory deadlines, normally one month. Complain to the UK ICO (ico.org.uk) or your competent EEA supervisory authority."
      ],
      [
        "Security and children",
        "Access restrictions, private storage and expiring tickets help protect information. No system is infallible. Do not provide sensitive personal information in public reviews. Age eligibility and safeguards must be assessed before unrestricted launch."
      ]
    ],
    "fr": [
      "Politique de confidentialité",
      [
        "Responsable et contact",
        "Le responsable du traitement des données personnelles décrit dans cette politique est DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk. Les contrats de sous-traitance et garanties de transferts internationaux doivent faire l’objet d’un suivi."
      ],
      [
        "Données et finalités",
        "Identifiants, email, nom affiché, connexion et préférences : gestion du compte et fourniture (contrat). Abonnement, références de paiement, factures et parrainage : facturation, commissions, comptabilité (contrat et obligations légales). Journaux de téléchargement, identifiants de session hachés, limitations et événements de sécurité : lutte contre les abus et fraude (intérêt légitime). Avis et communauté : publication et modération (contrat/intérêt légitime). Support et demandes RGPD : traitement des demandes et respect de la loi. Mesure d'audience et marketing facultatifs uniquement avec base légale et consentement lorsque requis."
      ],
      [
        "Destinataires et transferts",
        "Base44 assure l'hébergement et l'authentification, Google Drive et les stockages configurés conservent les fichiers, Stripe traite les paiements et peut vérifier l'identité pour les versements. Les connexions sociales et services intégrés peuvent recevoir des données lors de leur utilisation. Les transferts hors Royaume-Uni/EEE nécessitent les garanties applicables, notamment adéquation ou clauses contractuelles et évaluations. Contacte-nous pour les détails."
      ],
      [
        "Conservation",
        "Les données du compte sont conservées le temps nécessaire au service et aux litiges légitimes ; les documents financiers selon les durées légales. Les données de sécurité et de parrainage sont limitées aux besoins de protection, de commission, de preuve et de conformité. Les délais opérationnels et procédures d'effacement doivent être validés par audit."
      ],
      [
        "Tes droits",
        "Selon les conditions applicables : accès, rectification, effacement, limitation, portabilité, opposition (notamment prospection), retrait du consentement et contestation de certaines décisions automatisées. Écris au contact indiqué. Réponse dans les délais légaux, généralement un mois. Réclamation auprès de l'ICO (ico.org.uk) ou de l'autorité compétente de l'EEE."
      ],
      [
        "Sécurité et mineurs",
        "Stockages privés, restrictions et liens expirants contribuent à la sécurité. Aucun système n'est infaillible. Ne publie pas de données sensibles dans les avis. Les règles d'âge et mesures de protection doivent être évaluées avant ouverture sans restriction."
      ]
    ]
  },
  "cookies": {
    "en": [
      "Cookies and similar technologies",
      [
        "Website operator and controller",
        "DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk."
      ],
      [
        "Essential storage",
        "Authentication, security, media delivery and user-requested functionality may require cookies or device storage. The __Host-vh_media cookie binds media tickets to a browser for up to 24 hours. Language and consent preferences support the interface. The consent choice is stored locally in vicehub_cookie_consent_v1."
      ],
      [
        "Optional technologies",
        "Analytics, marketing and affiliate tracking require consent where applicable. The referral attribution value is designed to last up to 60 days. We do not treat consent to optional purposes as a requirement to browse or purchase. Marketing pop-up frequency is maintained in memory for the current visit unless a lawful storage preference is available."
      ],
      [
        "Control",
        "Use Cookie settings in the footer to reject optional technologies, accept or customise preferences, and withdraw consent. Browser controls may delete or block storage. Third-party sign-in or payment providers have their own notices. A live cookie/SDK inventory remains necessary before launch."
      ]
    ],
    "fr": [
      "Politique cookies et traceurs",
      [
        "Exploitant et responsable du traitement",
        "DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk."
      ],
      [
        "Stockage essentiel",
        "Authentification, sécurité, fourniture des vidéos et fonctionnalités demandées peuvent nécessiter des cookies ou du stockage local. Le cookie __Host-vh_media lie les liens vidéo au navigateur pendant 24 heures maximum. Les préférences de langue et de consentement servent à l'interface. Le choix est conservé localement dans vicehub_cookie_consent_v1."
      ],
      [
        "Traceurs facultatifs",
        "Mesure d'audience, marketing et suivi de parrainage requièrent un consentement lorsqu'il est applicable. L'attribution du parrainage est conçue pour durer jusqu'à 60 jours. Le consentement facultatif n'est pas une condition d'accès ni d'achat. La fréquence des pop-ups est conservée en mémoire pour la visite en cours, sauf préférence de stockage licite."
      ],
      [
        "Contrôle",
        "Paramètres cookies dans le footer : refuser, accepter ou personnaliser puis retirer son consentement. Le navigateur permet aussi de supprimer ou bloquer les traceurs. Les services tiers de connexion et de paiement ont leurs propres notices. Un inventaire réel des cookies et SDK reste indispensable avant lancement."
      ]
    ]
  },
  "copyright": {
    "en": [
      "Copyright, licences and content reports",
      [
        "Platform operator",
        "DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk. DROPEAT LTD handles reports concerning VICEHUB without claiming ownership of third-party works."
      ],
      [
        "Rights first",
        "VICEHUB does not own third-party game footage, music, voices, logos or artwork merely by hosting it. Commercial distribution requires appropriate rights. Test products are not licensed for public redistribution until cleared. A subscription is not a universal commercial licence."
      ],
      [
        "Report a concern",
        "Email contact@dropeat.co.uk with the subject Copyright report. Provide the exact URL or item ID, description of the protected work, basis of ownership or authority, contact details and a good-faith explanation. For unlawful content include enough information to locate and assess it; do not send unnecessary sensitive data."
      ],
      [
        "Review and action",
        "We assess notices, may restrict or remove content where appropriate, communicate reasons when legally required, and provide a route to contest a decision. Repeat infringement and abuse may lead to proportionate restrictions. Rights holders and users retain available legal remedies."
      ],
      [
        "Monetisation",
        "TikTok, Instagram and other platforms set their own originality, eligibility and advertising rules. Review the licence and those rules before publishing. No guarantee of monetisation."
      ]
    ],
    "fr": [
      "Droits d’auteur, licences et signalements",
      [
        "Exploitant de la plateforme",
        "DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk. DROPEAT LTD traite les signalements sans revendiquer la propriété des œuvres de tiers."
      ],
      [
        "Droits nécessaires",
        "L'hébergement de séquences de jeux, musiques, voix, logos et images tiers ne confère aucun droit de propriété. La distribution commerciale exige les autorisations appropriées. Les produits test ne sont pas commercialisables avant vérification. Un abonnement ne vaut pas licence universelle."
      ],
      [
        "Signaler",
        "Écris à contact@dropeat.co.uk, objet Signalement droits d'auteur. Indique l'URL ou l'identifiant précis, l'œuvre concernée, tes droits ou ton mandat, tes coordonnées et le motif de bonne foi. Pour un contenu illicite, fournis les informations nécessaires à sa localisation et son examen."
      ],
      [
        "Traitement",
        "Les signalements sont évalués ; un contenu peut être restreint ou retiré. Les motifs sont communiqués lorsque requis et une contestation est possible. Les récidives et abus peuvent justifier des restrictions proportionnées. Les recours légaux restent ouverts."
      ],
      [
        "Monétisation",
        "TikTok, Instagram et les autres plateformes appliquent leurs propres règles d’originalité, d’éligibilité et de publicité. Vérifie les licences et ces conditions avant publication. Aucun revenu garanti."
      ]
    ]
  },
  "contact": {
    "en": [
      "Contact and support",
      [
        "Contact",
        "DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk."
      ],
      [
        "Choose a subject",
        "Use Membership / Cancellation, Refunds, Copyright, Privacy or Technical support. Include the relevant account email, order reference or content URL, but never passwords or full card details."
      ],
      [
        "Complaints and rights",
        "Contact DROPEAT LTD to resolve complaints without accepting a promotional offer. Statutory remedies remain available, including complaints to the ICO or competent EEA supervisory authority for personal data."
      ]
    ],
    "fr": [
      "Contact et assistance",
      [
        "Contact",
        "DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk."
      ],
      [
        "Choisir un motif",
        "Abonnement / Résiliation, Remboursement, Droits d’auteur, Confidentialité ou Assistance technique. Indiquez l’adresse du compte, la référence de commande ou l’URL utile, sans transmettre de mot de passe ni de numéro de carte complet."
      ],
      [
        "Réclamations et droits",
        "Adressez vos réclamations à DROPEAT LTD sans obligation d’accepter une offre promotionnelle. Vos recours légaux restent ouverts, notamment auprès de l’ICO ou de l’autorité compétente de l’EEE pour les données personnelles."
      ]
    ]
  },
  "seller-terms": {
    "en": [
      "Creator and seller terms",
      [
        "Availability",
        "Third-party seller listings and sales are not enabled under the current subscription-only commercial model. Separate seller onboarding and agreements with DROPEAT LTD are required before opening a marketplace."
      ],
      [
        "Rights and duties",
        "Sellers must have all necessary distribution rights and supply accurate information. No seller payout or commission is guaranteed. Tax, refunds, chargebacks, consumer protections and identity checks must be specified in the future seller agreement."
      ]
    ],
    "fr": [
      "Conditions créateurs et vendeurs",
      [
        "Disponibilité",
        "La vente par des tiers n’est pas ouverte dans le modèle actuel par abonnement. Un contrat et un processus d’intégration distincts avec DROPEAT LTD sont requis avant toute ouverture d’une place de marché."
      ],
      [
        "Droits et obligations",
        "Les vendeurs doivent détenir tous les droits nécessaires et fournir des informations exactes. Aucun versement ou commission n’est garanti. Le futur contrat précisera la fiscalité, les remboursements, les contestations de paiement, la protection des consommateurs et les vérifications d’identité."
      ]
    ]
  },
  "about": {
    "en": [
      "About VICEHUB",
      [
        "Our platform",
        "VICEHUB is an independent creator platform operated by DROPEAT LTD. It is not affiliated with Rockstar Games or Take-Two Interactive."
      ],
      [
        "Contact",
        "DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk."
      ]
    ],
    "fr": [
      "À propos de VICEHUB",
      [
        "Notre plateforme",
        "VICEHUB est une plateforme indépendante pour les créateurs exploitée par DROPEAT LTD. Elle n’est pas affiliée à Rockstar Games ou Take-Two Interactive."
      ],
      [
        "Contact",
        "DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk."
      ]
    ]
  }
};
const related=[["legal-notice","Legal notice","Mentions légales"],["terms","Terms of use","CGU"],["sales-terms","Terms of sale","CGV"],["privacy","Privacy","Confidentialité"],["cookies","Cookies","Cookies"],["refunds","Cancellation & refunds","Résiliation et remboursements"],["copyright","Copyright & reports","Droits d’auteur"],["referral-terms","Referral terms","Parrainage"],["seller-terms","Seller terms","Conditions vendeurs"],["analytics-privacy","Analytics privacy","Mesure d’audience"]];
export default function LegalPage({slug,title}){const locale=useLocale(),fr=locale==="fr",page=pages[slug]?.[fr?"fr":"en"];return <SiteFrame eyebrow="VICEHUB / LEGAL"><article className="vh-legal-document"><small>VICEHUB · DROPEAT LTD · {fr?"Mis à jour le 1 décembre 2026":"Updated 1 December 2026"}</small><h1>{page?.[0]||title}</h1><section aria-label={fr?"Identité de la société":"Company identity"}><h2>DROPEAT LTD</h2><p>{fr?"DROPEAT LTD, société de droit anglais (private limited company) immatriculée en Angleterre et au Pays de Galles sous le numéro 17557731, siège social : 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, Royaume-Uni. Contact : contact@dropeat.co.uk.":"DROPEAT LTD, a private limited company registered in England and Wales (company number 17557731), registered office: 71–75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom. Contact: contact@dropeat.co.uk."}</p><a href="mailto:contact@dropeat.co.uk">contact@dropeat.co.uk</a></section><nav aria-label={fr?"Documents juridiques":"Legal documents"}>{related.map(([s,en,f])=><Link key={s} to={"/"+s} aria-current={s===slug?"page":undefined}>{fr?f:en}</Link>)}</nav>{page?.slice(1).map(([h,p])=><section key={h}><h2>{h}</h2><p>{p}</p></section>)}{slug==="cookies"&&<button type="button" onClick={()=>window.dispatchEvent(new Event("vicehub:open-cookie-settings"))}>{fr?"Paramètres cookies":"Cookie settings"}</button>}<a href="mailto:contact@dropeat.co.uk">contact@dropeat.co.uk</a></article></SiteFrame>}
