-- Ajoute les deux segments manquants aux enums type_structure (registre) et profil_organisation (métier)
-- Segments ajoutés : auto_entrepreneur, comedy_clubs
-- tiers_lieu existe déjà dans type_structure (pas de tarif seedé jusqu'ici)
-- auto_entrepreneur existe déjà dans profil_organisation (côté conteneur)
-- comedy_clubs est nouveau des deux côtés

-- Enum type_structure (registre central) : ajout des 2 valeurs manquantes
ALTER TYPE "public"."type_structure" ADD VALUE IF NOT EXISTS 'auto_entrepreneur';
ALTER TYPE "public"."type_structure" ADD VALUE IF NOT EXISTS 'comedy_clubs';

-- Enum profil_organisation (schéma métier) : ajout des 2 valeurs manquantes
-- tiers_lieu et comedy_clubs sont nouveaux ; auto_entrepreneur existe déjà
ALTER TYPE "public"."profil_organisation" ADD VALUE IF NOT EXISTS 'tiers_lieu';
ALTER TYPE "public"."profil_organisation" ADD VALUE IF NOT EXISTS 'comedy_clubs';
