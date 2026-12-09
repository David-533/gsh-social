import { auth } from "../firebase";

export const EMAIL_NOT_CONFIRMED = "email-not-confirmed";
export const EMAIL_NOT_CONFIRMED_MESSAGE = "Confirme ton adresse e-mail pour publier ou écrire : clique sur le lien reçu par e-mail (regarde aussi dans les indésirables).";

// Publier, commenter, écrire et créer un groupe demandent une adresse e-mail confirmée (les règles Firestore le vérifient aussi).
// Les comptes Google ont déjà une adresse confirmée. Si l'adresse vient d'être confirmée, on rafraîchit le jeton pour que les règles le voient.
export const ensureEmailVerified = async () => {
  const user = auth.currentUser;
  if (!user || !user.providerData.some(provider => provider.providerId === "password")) return;
  if (!user.emailVerified) await user.reload().catch(() => {});
  if (!user.emailVerified) {
    const error = new Error(EMAIL_NOT_CONFIRMED_MESSAGE);
    error.code = EMAIL_NOT_CONFIRMED;
    throw error;
  }
  const token = await user.getIdTokenResult();
  if (!token.claims.email_verified) await user.getIdToken(true);
};

export const isEmailNotConfirmed = error => error?.code === EMAIL_NOT_CONFIRMED;
