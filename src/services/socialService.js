import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { compressImage } from "../utils/imageCompression";
import { filterSearchableUsers } from "../utils/userSearch";

const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

// Envoie un fichier (ou une image en « data URL ») à Cloudinary et renvoie son lien https.
const uploadToCloudinary = async (file, resourceType) => {
  if (!cloudName || !uploadPreset) throw new Error("cloudinary-not-configured");
  const body = new FormData();
  body.append("file", file);
  body.append("upload_preset", uploadPreset);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`, { method: "POST", body });
  if (!response.ok) throw new Error("cloudinary-upload-failed");
  const result = await response.json();
  return result.secure_url;
};

const uploadVideo = file => uploadToCloudinary(file, "video");

// Photo : envoyée à Cloudinary, qui la sert à la bonne taille et dans le format le plus léger
// (f_auto, q_auto) : bien plus nette que la même image stockée dans Firestore. Si Cloudinary est
// indisponible ou mal réglé, la photo est réduite et enregistrée dans Firestore comme avant.
const uploadPhoto = async file => {
  try {
    const source = await compressImage(file, 2560, 4000000, 0.9);
    const url = await uploadToCloudinary(source, "image");
    return url.replace("/upload/", "/upload/f_auto,q_auto:best,w_2000,c_limit/");
  } catch (error) {
    console.warn("Photo enregistrée dans Firestore (Cloudinary indisponible)", error);
    // Plafond des règles Firestore : 850 000 caractères (un document fait 1 Mo au maximum).
    return compressImage(file, 2048, 820000, 0.92);
  }
};

const usernameKey = value => encodeURIComponent(value.trim().toLocaleLowerCase("fr-FR"));
const userReference = uid => doc(db, "users", uid);
const usernameReference = pseudo => doc(db, "usernameReservations", usernameKey(pseudo));

export const ensureUserProfile = async (firebaseUser, requestedPseudo = "") => {
  const profileRef = userReference(firebaseUser.uid);
  const profileSnapshot = await getDoc(profileRef);
  if (profileSnapshot.exists()) {
    // L'e-mail ne doit plus être stocké dans le profil public : on le retire des anciens profils.
    const { email: legacyEmail, ...publicProfile } = profileSnapshot.data();
    if (legacyEmail !== undefined) updateDoc(profileRef, { email: deleteField() }).catch(() => {});
    return { id: firebaseUser.uid, uid: firebaseUser.uid, ...publicProfile, email: firebaseUser.email || "" };
  }

  const pseudo = requestedPseudo.trim() || firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "Membre";
  const normalizedPseudo = pseudo.toLocaleLowerCase("fr-FR");
  const reservationRef = usernameReference(pseudo);
  const profile = {
    pseudo,
    usernameLower: normalizedPseudo,
    photo: firebaseUser.photoURL || "",
    bio: "",
    profilePublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await runTransaction(db, async transaction => {
    const reservation = await transaction.get(reservationRef);
    if (reservation.exists() && reservation.data().uid !== firebaseUser.uid) {
      throw new Error("Ce pseudo est déjà utilisé. Choisis-en un autre.");
    }
    transaction.set(reservationRef, { uid: firebaseUser.uid, usernameLower: normalizedPseudo });
    transaction.set(profileRef, profile);
  });

  return { id: firebaseUser.uid, uid: firebaseUser.uid, ...profile, email: firebaseUser.email || "" };
};

export const updateUserProfile = async (uid, changes) => {
  const profileRef = userReference(uid);
  const currentSnapshot = await getDoc(profileRef);
  if (!currentSnapshot.exists()) throw new Error("Profil introuvable.");
  const current = currentSnapshot.data();
  const nextPseudo = changes.pseudo?.trim() || current.pseudo;
  const nextLower = nextPseudo.toLocaleLowerCase("fr-FR");
  const currentReservation = usernameReference(current.pseudo);
  const nextReservation = usernameReference(nextPseudo);

  await runTransaction(db, async transaction => {
    const currentReservationSnapshot = await transaction.get(currentReservation);
    const nextReservationSnapshot = nextReservation.path === currentReservation.path
      ? currentReservationSnapshot
      : await transaction.get(nextReservation);
    if (nextReservationSnapshot.exists() && nextReservationSnapshot.data().uid !== uid) {
      throw new Error("Ce pseudo est déjà utilisé.");
    }
    if (currentReservation.path !== nextReservation.path && currentReservationSnapshot.data()?.uid === uid) {
      transaction.delete(currentReservation);
    }
    transaction.set(nextReservation, { uid, usernameLower: nextLower });
    transaction.set(profileRef, {
      ...changes,
      pseudo: nextPseudo,
      usernameLower: nextLower,
      email: deleteField(),
      updatedAt: serverTimestamp(),
    }, { merge: true });
  });
};

export const uploadProfilePhoto = async (uid, dataUrl) => {
  const response = await fetch(dataUrl);
  const image = await response.blob();
  return compressImage(image, 512, 240000);
};

export const searchUsers = async (searchText, currentUid) => {
  const term = searchText.trim().toLocaleLowerCase("fr-FR");
  if (term.length < 2) return [];
  const usersQuery = query(
    collection(db, "users"),
    where("usernameLower", ">=", term),
    where("usernameLower", "<=", `${term}\uf8ff`),
    orderBy("usernameLower"),
    limit(20),
  );
  const result = await getDocs(usersQuery);
  return filterSearchableUsers(result.docs.map(user => ({ id: user.id, ...user.data() })), term, currentUid);
};

export const subscribeUserProfile = (uid, callback, onError) => onSnapshot(
  userReference(uid),
  snapshot => callback(snapshot.exists() ? { id: snapshot.id, uid: snapshot.id, ...snapshot.data() } : null),
  onError,
);

export const updateProfileVisibility = (uid, profilePublic) => updateDoc(userReference(uid), {
  profilePublic,
  email: deleteField(),
  updatedAt: serverTimestamp(),
});

// Les `limitCount` publications les plus récentes de la communauté (toi compris), en direct.
// Les dates en attente d'écriture sont estimées pour qu'une nouvelle publication s'affiche aussitôt.
export const subscribeCommunity = (limitCount, callback, onError) => {
  const feedQuery = query(
    collection(db, "posts"),
    where("surface", "==", "feed"),
    orderBy("createdAt", "desc"),
    limit(limitCount),
  );
  return onSnapshot(feedQuery, snapshot => {
    callback(
      snapshot.docs.map(post => ({ id: post.id, ...post.data({ serverTimestamps: "estimate" }) })),
      snapshot.size >= limitCount,
    );
  }, onError);
};

export const createPost = async ({ user, text, file, surface = "feed" }) => {
  const postRef = doc(collection(db, "posts"));
  let mediaUrl = "";
  let mediaType = "";

  if (file) {
    if (file.type.startsWith("video/")) {
      mediaUrl = await uploadVideo(file);
      mediaType = "video";
    } else {
      mediaUrl = await uploadPhoto(file);
      mediaType = "image";
    }
  }

  await setDoc(postRef, {
    authorId: user.uid,
    authorName: user.pseudo,
    authorPhoto: user.photo || "",
    text: text.trim(),
    mediaUrl,
    mediaType,
    mediaPath: "",
    surface,
    createdAt: serverTimestamp(),
  });
};

export const togglePostLike = async (postId, uid) => {
  const likeRef = doc(db, "posts", postId, "likes", uid);
  await runTransaction(db, async transaction => {
    const likeSnapshot = await transaction.get(likeRef);
    if (likeSnapshot.exists()) transaction.delete(likeRef);
    else transaction.set(likeRef, { uid, createdAt: serverTimestamp() });
  });
};

export const addPostComment = async (postId, user, text) => {
  const comment = text.trim();
  if (!comment) return;
  const commentRef = await addDoc(collection(db, "posts", postId, "comments"), {
    authorId: user.uid,
    authorName: user.pseudo,
    authorPhoto: user.photo || "",
    text: comment,
    createdAt: serverTimestamp(),
  });
  return commentRef.id;
};

export const subscribePostComments = (postId, callback, onError) => {
  const commentsQuery = query(collection(db, "posts", postId, "comments"), orderBy("createdAt", "asc"), limit(100));
  return onSnapshot(commentsQuery, snapshot => {
    callback(snapshot.docs.map(comment => ({ id: comment.id, ...comment.data() })));
  }, onError);
};

export const subscribePostLikes = (postId, uid, callback, onError) => {
  const likesRef = collection(db, "posts", postId, "likes");
  const unsubscribe = onSnapshot(likesRef, snapshot => {
    callback({ count: snapshot.size, liked: snapshot.docs.some(like => like.id === uid) });
  }, onError);
  return unsubscribe;
};

export const recordPostView = async (postId, uid, authorId) => {
  if (!uid || uid === authorId) return false;
  const viewRef = doc(db, "posts", postId, "views", uid);
  return runTransaction(db, async transaction => {
    const viewSnapshot = await transaction.get(viewRef);
    if (viewSnapshot.exists()) return false;
    transaction.set(viewRef, { uid, viewedAt: serverTimestamp() });
    return true;
  });
};

export const subscribePostViews = (postId, callback, onError) => onSnapshot(
  collection(db, "posts", postId, "views"),
  snapshot => callback(snapshot.size),
  onError,
);

export const subscribeMembers = (callback, onError) => onSnapshot(
  query(collection(db, "users"), orderBy("usernameLower"), limit(100)),
  snapshot => callback(snapshot.docs.map(member => ({ id: member.id, ...member.data() }))),
  onError,
);

export const toggleFollow = async (currentUid, targetUid) => {
  if (currentUid === targetUid) return;
  const followingRef = doc(db, "users", currentUid, "following", targetUid);
  const followerRef = doc(db, "users", targetUid, "followers", currentUid);
  await runTransaction(db, async transaction => {
    const followingSnapshot = await transaction.get(followingRef);
    if (followingSnapshot.exists()) {
      transaction.delete(followingRef);
      transaction.delete(followerRef);
    } else {
      transaction.set(followingRef, { uid: targetUid, createdAt: serverTimestamp() });
      transaction.set(followerRef, { uid: currentUid, createdAt: serverTimestamp() });
    }
  });
};

export const subscribeFollowState = (currentUid, targetUid, callback, onError) => onSnapshot(
  doc(db, "users", currentUid, "following", targetUid),
  snapshot => callback(snapshot.exists()),
  onError,
);

export const subscribeFollowCounts = (uid, callback, onError) => {
  const unsubs = ["followers", "following"].map(kind => onSnapshot(
    collection(db, "users", uid, kind),
    snapshot => callback(kind, snapshot.size),
    onError,
  ));
  return () => unsubs.forEach(unsubscribe => unsubscribe());
};

export const subscribeUserPosts = (uid, callback, onError) => onSnapshot(
  query(collection(db, "posts"), where("authorId", "==", uid), limit(100)),
  snapshot => callback(snapshot.docs
    .map(post => ({ id: post.id, ...post.data() }))
    .sort((left, right) => (right.createdAt?.toMillis?.() || 0) - (left.createdAt?.toMillis?.() || 0))),
  onError,
);

export const deletePost = async post => {
  await deleteDoc(doc(db, "posts", post.id));
};
