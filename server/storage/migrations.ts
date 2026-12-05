/**
 * Migrações do banco SQLite, em ordem. Cada uma roda uma única vez, dentro de
 * uma transação, e fica registrada em `schema_migrations`.
 *
 * Regras:
 * - Nunca edite uma migração que já foi aplicada em algum banco: crie outra.
 * - Campos novos da ficha NÃO precisam de migração: eles caem automaticamente
 *   na coluna `extra` (JSON) da tabela correspondente. Só crie migração para
 *   promover um campo a coluna (para consultar/indexar) ou para tabelas novas.
 * - Ao promover um campo de `extra` para coluna, a migração deve mover os
 *   valores existentes (json_extract + json_remove).
 */

export interface Migration {
  version: number;
  name: string;
  up: string;
}

// Colunas comuns de listas da ficha: a chave é (character_id, id) porque os
// ids dos itens são gerados no cliente e só são únicos dentro de uma ficha.
const LIST_KEYS = `
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  sort_order INTEGER NOT NULL`;

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'esquema inicial da ficha',
    up: `
      -- Ficha: identidade, metadados e campos escalares
      CREATE TABLE characters (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        vocation TEXT,
        main_container TEXT,
        -- quais listas a ficha possui (distingue lista vazia de lista ausente)
        collections TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(collections)),
        schema_version INTEGER NOT NULL DEFAULT 1,
        revision INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra))
      ) STRICT;
      CREATE INDEX characters_active_updated ON characters(deleted_at, updated_at DESC);

      -- Atributos (físico, mental, emoção...): valor = faces do dado
      CREATE TABLE character_attributes (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        attribute TEXT NOT NULL,
        value ANY,
        sort_order INTEGER NOT NULL,
        PRIMARY KEY (character_id, attribute)
      ) STRICT;

      -- Recursos com atual/máximo/dado: hp, sanity (Determinação), hope, defensive_charges...
      CREATE TABLE character_resources (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        resource TEXT NOT NULL,
        current ANY,
        max ANY,
        die ANY,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, resource)
      ) STRICT;

      -- Ferimentos por atributo
      CREATE TABLE character_wounds (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        attribute TEXT NOT NULL,
        count ANY,
        PRIMARY KEY (character_id, attribute)
      ) STRICT;

      -- Estado de vitalidade (marcos, ferimentos pendentes, lesão, terminal)
      CREATE TABLE character_vitality (
        character_id TEXT PRIMARY KEY REFERENCES characters(id) ON DELETE CASCADE,
        half_marker TEXT CHECK (half_marker IS NULL OR json_valid(half_marker)),
        pending_wound_choices ANY,
        injury_test_pending INTEGER,
        terminal INTEGER,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra))
      ) STRICT;

      -- Condições ativas/inativas (pavor e futuras condições)
      CREATE TABLE character_conditions (
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        condition TEXT NOT NULL,
        active INTEGER,
        source TEXT,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, condition)
      ) STRICT;

      CREATE TABLE pericias (${LIST_KEYS},
        name TEXT,
        training ANY,
        is_generic INTEGER,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, id)
      ) STRICT;

      -- Habilidades (chave "skills" na ficha)
      CREATE TABLE skills (${LIST_KEYS},
        name TEXT,
        origin TEXT,
        cost TEXT,
        effect TEXT,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, id)
      ) STRICT;

      CREATE TABLE inventory_items (${LIST_KEYS},
        name TEXT,
        description TEXT,
        type TEXT,
        container_id TEXT,
        grid_position TEXT CHECK (grid_position IS NULL OR json_valid(grid_position)),
        rotation ANY,
        shape TEXT CHECK (shape IS NULL OR json_valid(shape)),
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, id)
      ) STRICT;

      -- Armas. Uma arma do inventário tem o MESMO id do item em inventory_items
      -- (relação 1:1 opcional, sem FK porque armas podem existir sem item).
      CREATE TABLE weapons (${LIST_KEYS},
        name TEXT,
        category TEXT,
        damage_dice_count ANY,
        damage_dice_sides ANY,
        critical_threshold ANY,
        critical_multiplier ANY,
        skill TEXT,
        attribute TEXT,
        range TEXT,
        is_active INTEGER,
        has_extra_effect INTEGER,
        extra_effect TEXT,
        tags TEXT CHECK (tags IS NULL OR json_valid(tags)),
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, id)
      ) STRICT;

      CREATE TABLE insanities (${LIST_KEYS},
        name TEXT,
        description TEXT,
        type TEXT,
        compulsoes ANY,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, id)
      ) STRICT;

      CREATE TABLE paranormal_powers (${LIST_KEYS},
        name TEXT,
        description TEXT,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, id)
      ) STRICT;

      CREATE TABLE rituals (${LIST_KEYS},
        active_version ANY,
        slot_index ANY,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, id)
      ) STRICT;

      CREATE TABLE ritual_versions (
        character_id TEXT NOT NULL,
        ritual_id TEXT NOT NULL,
        version_index INTEGER NOT NULL,
        name TEXT,
        circle TEXT,
        cost TEXT,
        duration TEXT,
        resistance ANY,
        type TEXT,
        description TEXT,
        retained INTEGER,
        extra TEXT CHECK (extra IS NULL OR json_valid(extra)),
        PRIMARY KEY (character_id, ritual_id, version_index),
        FOREIGN KEY (character_id, ritual_id) REFERENCES rituals(character_id, id) ON DELETE CASCADE
      ) STRICT;

      -- Histórico: cópia completa da ficha antes de alterações (rede de segurança)
      CREATE TABLE character_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
        revision INTEGER NOT NULL,
        schema_version INTEGER NOT NULL,
        reason TEXT NOT NULL,
        data TEXT NOT NULL CHECK (json_valid(data)),
        created_at TEXT NOT NULL
      ) STRICT;
      CREATE INDEX character_snapshots_by_character ON character_snapshots(character_id, created_at DESC);
    `,
  },
];
