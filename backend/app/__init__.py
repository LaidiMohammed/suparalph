"""SupaRalph — backend d'audit de sessions (Milestone 2).

Audit JWT (format, signature, expiration, weak secrets) et sonde RLS/PostgREST,
avec application stricte de scope.txt : toute cible hors périmètre est refusée
en HTTP 403 avant d'envoyer le moindre paquet.
"""
