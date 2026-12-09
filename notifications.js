(function () {
  "use strict";

  // La connexion à la base est celle de commun.js (PG.sb)
  var sb = (window.PG && window.PG.sb) || window.supabaseClient || null;
  if (!sb) return;

  var compteur = document.getElementById("compteurAlertes");
  var banniere = document.getElementById("banniereAlertes");
  var liste = document.getElementById("listeAlertes");
  var btnVoir = document.getElementById("btnVoirAlertes");

  function formaterDate(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Porto-Novo" });
    } catch (e) { return iso; }
  }

  /* =========================================================
     SUPPRESSION
     La base ne renvoie aucune erreur si la suppression est
     interdite : elle renvoie simplement 0 ligne supprimée.
     On vérifie donc le résultat pour prévenir le patron.
     ========================================================= */
  function verifierSuppression(res) {
    if (res.error) {
      console.error("Erreur suppression notifs:", res.error);
      window.alert("Suppression impossible. Réessayez dans un instant.");
      return false;
    }
    if (!res.data || res.data.length === 0) {
      window.alert("Suppression refusée par la base. Il faut d'abord exécuter le SQL de suppression dans Supabase.");
      return false;
    }
    return true;
  }

  function supprimerUne(n) {
    if (!window.confirm("Supprimer cette notification ?")) { return; }
    sb.from("notifications_patron").delete().eq("id", n.id).select("id").then(function (res) {
      verifierSuppression(res);
      chargerNotifications();
    });
  }

  // Supprime toutes les alertes déjà vues (les non vues sont conservées)
  function supprimerLesVues() {
    if (!window.confirm("Supprimer toutes les notifications déjà vues ?\n\nLes notifications non vues sont conservées.")) { return; }
    sb.from("notifications_patron").delete().eq("lu", true).select("id").then(function (res) {
      verifierSuppression(res);
      chargerNotifications();
    });
  }

  function chargerNotifications() {
    sb.from("notifications_patron")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(30)
      .then(function (res) {
        if (res.error) {
          console.error("Erreur notifs:", res.error);
          return;
        }
        var notifs = res.data || [];
        var nonLues = notifs.filter(function (n) { return !n.lu; });
        var lues = notifs.filter(function (n) { return n.lu; });

        if (compteur) {
          compteur.textContent = nonLues.length;
          compteur.hidden = nonLues.length === 0;
        }

        if (banniere) {
          banniere.hidden = nonLues.length === 0;
        }

        if (liste) {
          liste.replaceChildren();
          if (notifs.length === 0) {
            var vide = document.createElement("p");
            vide.className = "aide";
            vide.textContent = "Aucune alerte pour le moment.";
            liste.appendChild(vide);
            return;
          }

          // Bouton pour nettoyer d'un coup toutes les alertes déjà vues
          if (lues.length > 0) {
            var btnToutes = document.createElement("button");
            btnToutes.className = "btn btn-small btn-ghost";
            btnToutes.type = "button";
            btnToutes.textContent = "Supprimer toutes les alertes vues (" + lues.length + ")";
            btnToutes.style.marginBottom = "12px";
            btnToutes.onclick = supprimerLesVues;
            liste.appendChild(btnToutes);
          }

          notifs.forEach(function (n) {
            var div = document.createElement("div");
            div.className = "alerte-item" + (n.lu ? " is-read" : "");

            // Le texte est toujours inséré comme du texte (jamais comme du code HTML)
            var info = document.createElement("div");
            var texte = document.createElement("p");
            texte.className = "alerte-text";
            texte.textContent = "🔑 " + (n.message || "Modification de mot de passe");
            var date = document.createElement("p");
            date.className = "alerte-date";
            date.textContent = "Le " + formaterDate(n.created_at);
            info.appendChild(texte);
            info.appendChild(date);
            div.appendChild(info);

            // Zone des boutons à droite : "J'ai vu" (si non lu) + "Supprimer"
            var actions = document.createElement("div");
            actions.style.display = "flex";
            actions.style.alignItems = "center";
            actions.style.gap = "10px";
            actions.style.flexWrap = "wrap";

            if (!n.lu) {
              var btnVu = document.createElement("button");
              btnVu.className = "btn btn-small btn-primary";
              btnVu.type = "button";
              btnVu.textContent = "J'ai vu ✓";
              btnVu.onclick = function () {
                sb.from("notifications_patron").update({ lu: true }).eq("id", n.id).then(function () {
                  chargerNotifications();
                });
              };
              actions.appendChild(btnVu);
            } else {
              var vuTxt = document.createElement("span");
              vuTxt.style.opacity = "0.6";
              vuTxt.style.fontSize = "0.85rem";
              vuTxt.textContent = "Vu ✓";
              actions.appendChild(vuTxt);
            }

            var btnSuppr = document.createElement("button");
            btnSuppr.className = "btn btn-small btn-ghost";
            btnSuppr.type = "button";
            btnSuppr.textContent = "Supprimer";
            btnSuppr.setAttribute("aria-label", "Supprimer cette notification");
            btnSuppr.onclick = function () { supprimerUne(n); };
            actions.appendChild(btnSuppr);

            div.appendChild(actions);
            liste.appendChild(div);
          });
        }
      });
  }

  if (btnVoir) {
    btnVoir.onclick = function () {
      var tabBtn = document.querySelector('[data-tab="alertes"]');
      if (tabBtn) tabBtn.click();
    };
  }

  try {
    sb.channel("live-notifs")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications_patron" }, function () {
        chargerNotifications();
      })
      .subscribe();
  } catch (e) { /* temps réel indisponible */ }

  chargerNotifications();
})();
