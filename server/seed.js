import crypto from 'node:crypto';
import { db, initDatabase } from './db.js';
import { hashPassword } from './auth.js';
import { fitRecipes } from './recipesData.js';

export async function runSeed() {
  await initDatabase();

  // Checagem rápida em 1 única query para evitar centenas de round-trips em cada cold start
  const countsRes = await db.execute({
    sql: `SELECT
            (SELECT COUNT(*) FROM motivational_phrases) as phrases_count,
            (SELECT COUNT(*) FROM foods WHERE user_id IS NULL) as foods_count,
            (SELECT COUNT(*) FROM users WHERE id = 'user-mariana-silva') as mariana_count`,
    args: []
  });
  const counts = countsRes.rows[0] || {};
  const phrasesCount = Number(counts.phrases_count || 0);
  const foodsCount = Number(counts.foods_count || 0);
  const hasMariana = Number(counts.mariana_count || 0) > 0;

  const phrases = [
    "Pequenos passos, grandes mudanças.",
    "Seu progresso acontece um dia de cada vez.",
    "Consistência vale mais do que perfeição.",
    "Cuide do processo. Os resultados vêm com o tempo.",
    "Hoje é mais uma oportunidade de cuidar de você.",
    "Não precisa ser perfeito. Precisa ser consistente.",
    "Cada registro conta.",
    "Seu único objetivo hoje é dar o próximo passo.",
    "Resultados são construídos nos dias comuns.",
    "Tenha paciência com o seu processo.",
    "Você não precisa correr. Precisa continuar.",
    "Olhe para trás e reconheça o quanto já avançou.",
    "Disciplina hoje, resultados amanhã."
  ];

  if (phrasesCount < phrases.length) {
    await db.batch(
      phrases.map((text, i) => ({
        sql: 'INSERT OR IGNORE INTO motivational_phrases (id, text, active) VALUES (?, ?, 1)',
        args: [`phrase-${i + 1}`, text]
      })),
      'write'
    );
  }

  const globalFoods = [
    // Carnes & Aves
    { name: 'Peito de Frango Grelhado', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 31.0 },
    { name: 'Frango Desfiado Cozido', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 30.0 },
    { name: 'Patinho Moído Grelhado', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 32.0 },
    { name: 'Hambúrguer de Carne (Bovino)', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 25.0 },
    { name: 'Alcatra Grelhada', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 31.9 },
    { name: 'Coxão Mole Grelhado', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 32.4 },
    { name: 'Filé Mignon Grelhado', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 32.8 },
    { name: 'Sobrecoxa de Frango Assada', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 28.0 },
    { name: 'Carne Seca Cozida', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 26.5 },
    { name: 'Lombo Suíno Assado', category: 'Carnes & Aves', ref: 100, unit: 'g', prot: 28.0 },

    // Peixes & Frutos do Mar
    { name: 'Salmão Grelhado', category: 'Peixes & Frutos do Mar', ref: 100, unit: 'g', prot: 25.0 },
    { name: 'Filé de Tilápia', category: 'Peixes & Frutos do Mar', ref: 100, unit: 'g', prot: 26.0 },
    { name: 'Atum Sólido ao Natural', category: 'Peixes & Frutos do Mar', ref: 100, unit: 'g', prot: 26.0 },
    { name: 'Sardinha em Lata', category: 'Peixes & Frutos do Mar', ref: 100, unit: 'g', prot: 24.0 },
    { name: 'Camarão Cozido', category: 'Peixes & Frutos do Mar', ref: 100, unit: 'g', prot: 24.0 },
    { name: 'Merluza Assada', category: 'Peixes & Frutos do Mar', ref: 100, unit: 'g', prot: 24.0 },

    // Ovos
    { name: 'Ovos Cozidos / Mexidos', category: 'Ovos', ref: 100, unit: 'g', prot: 13.0 },
    { name: 'Clara de Ovo Cozida', category: 'Ovos', ref: 100, unit: 'g', prot: 11.0 },

    // Laticínios
    { name: 'Queijo Cottage Light', category: 'Laticínios', ref: 100, unit: 'g', prot: 12.0 },
    { name: 'Iogurte Grego Natural', category: 'Laticínios', ref: 100, unit: 'g', prot: 10.0 },
    { name: 'Iogurte Natural Desnatado', category: 'Laticínios', ref: 100, unit: 'g', prot: 4.0 },
    { name: 'Creme de Ricota Light', category: 'Laticínios', ref: 100, unit: 'g', prot: 9.0 },
    { name: 'Queijo Minas Frescal', category: 'Laticínios', ref: 100, unit: 'g', prot: 14.0 },
    { name: 'Leite Desnatado', category: 'Laticínios', ref: 200, unit: 'ml', prot: 6.0 },
    { name: 'Leite Integral', category: 'Laticínios', ref: 200, unit: 'ml', prot: 6.0 },
    { name: 'Queijo Mussarela', category: 'Laticínios', ref: 100, unit: 'g', prot: 22.0 },
    { name: 'Queijo Prato', category: 'Laticínios', ref: 100, unit: 'g', prot: 22.0 },
    { name: 'Queijo Parmesão Ralado', category: 'Laticínios', ref: 10, unit: 'g', prot: 3.5 },

    // Suplementos
    { name: 'Whey Protein Concentrado', category: 'Suplementos', ref: 30, unit: 'g', prot: 24.0 },
    { name: 'Whey Protein Isolado', category: 'Suplementos', ref: 30, unit: 'g', prot: 27.0 },
    { name: 'Proteína de Soja Isolada', category: 'Suplementos', ref: 30, unit: 'g', prot: 25.0 },
    { name: 'Barrinha de Proteína', category: 'Suplementos', ref: 1, unit: 'un', prot: 15.0 },

    // Vegetais & Leguminosas
    { name: 'Tofu Firme', category: 'Vegetais & Leguminosas', ref: 100, unit: 'g', prot: 15.0 },
    { name: 'Feijão Carioca Cozido', category: 'Vegetais & Leguminosas', ref: 100, unit: 'g', prot: 5.0 },
    { name: 'Feijão Preto Cozido', category: 'Vegetais & Leguminosas', ref: 100, unit: 'g', prot: 4.5 },
    { name: 'Lentilha Cozida', category: 'Vegetais & Leguminosas', ref: 100, unit: 'g', prot: 9.0 },
    { name: 'Grão de Bico Cozido', category: 'Vegetais & Leguminosas', ref: 100, unit: 'g', prot: 8.5 },
    { name: 'Ervilha Cozida', category: 'Vegetais & Leguminosas', ref: 100, unit: 'g', prot: 5.0 },
    { name: 'Edamame', category: 'Vegetais & Leguminosas', ref: 100, unit: 'g', prot: 11.0 },

    // Grãos & Cereais
    { name: 'Arroz Branco / Integral', category: 'Grãos & Cereais', ref: 100, unit: 'g', prot: 2.6 },
    { name: 'Aveia em Flocos', category: 'Grãos & Cereais', ref: 100, unit: 'g', prot: 14.0 },
    { name: 'Quinoa Cozida', category: 'Grãos & Cereais', ref: 100, unit: 'g', prot: 4.4 },
    { name: 'Chia', category: 'Grãos & Cereais', ref: 15, unit: 'g', prot: 2.5 },
    { name: 'Massa Integral Cozida', category: 'Grãos & Cereais', ref: 100, unit: 'g', prot: 5.0 },
    { name: 'Pão Integral em Fatias', category: 'Grãos & Cereais', ref: 50, unit: 'g', prot: 5.0 },
    { name: 'Torrada Integral', category: 'Grãos & Cereais', ref: 30, unit: 'g', prot: 4.0 },
    
    // Legumes & Verduras
    { name: 'Brócolis Cozido', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 2.8 },
    { name: 'Espinafre Refogado', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 3.0 },
    { name: 'Cenoura Cozida', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 0.8 },
    { name: 'Abobrinha Cozida', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 1.2 },
    { name: 'Couve Refogada', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 2.5 },
    { name: 'Batata Doce Cozida', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 1.6 },
    { name: 'Batata Inglesa Cozida', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 1.9 },
    { name: 'Mandioca Cozida', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 1.4 },
    { name: 'Beterraba Cozida', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 1.6 },
    { name: 'Tomate', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 0.9 },
    { name: 'Alface', category: 'Legumes & Verduras', ref: 100, unit: 'g', prot: 1.4 },

    // Frutas
    { name: 'Banana', category: 'Frutas', ref: 100, unit: 'g', prot: 1.1 },
    { name: 'Morango', category: 'Frutas', ref: 100, unit: 'g', prot: 0.7 },
    { name: 'Kiwi', category: 'Frutas', ref: 100, unit: 'g', prot: 1.1 },
    { name: 'Laranja', category: 'Frutas', ref: 100, unit: 'g', prot: 0.9 },
    { name: 'Mamão', category: 'Frutas', ref: 100, unit: 'g', prot: 0.5 },
    { name: 'Melão', category: 'Frutas', ref: 100, unit: 'g', prot: 0.8 },
    { name: 'Mexerica (Tangerina)', category: 'Frutas', ref: 100, unit: 'g', prot: 0.8 },
    { name: 'Maçã', category: 'Frutas', ref: 100, unit: 'g', prot: 0.3 },
    { name: 'Uva', category: 'Frutas', ref: 100, unit: 'g', prot: 0.7 },

    // Oleaginosas
    { name: 'Castanha-do-Pará', category: 'Oleaginosas', ref: 100, unit: 'g', prot: 18.0 },
    { name: 'Amendoim Torrado', category: 'Oleaginosas', ref: 100, unit: 'g', prot: 25.8 },
    { name: 'Pasta de Amendoim', category: 'Oleaginosas', ref: 15, unit: 'g', prot: 4.0 },
    { name: 'Amêndoa', category: 'Oleaginosas', ref: 100, unit: 'g', prot: 21.0 },
    { name: 'Nozes', category: 'Oleaginosas', ref: 100, unit: 'g', prot: 15.0 },
    { name: 'Semente de Abóbora', category: 'Oleaginosas', ref: 100, unit: 'g', prot: 30.0 }
  ];

  if (foodsCount < globalFoods.length) {
    await db.batch(
      globalFoods.map((food, idx) => ({
        sql: 'INSERT OR REPLACE INTO foods (id, user_id, name, category, reference_amount, reference_unit, protein_amount) VALUES (?, NULL, ?, ?, ?, ?, ?)',
        args: [`food-global-${idx + 1}`, food.name, food.category, food.ref, food.unit, food.prot]
      })),
      'write'
    );
  }

  const marianaId = 'user-mariana-silva';
  const marianaEmail = 'mariana@vitatrack.com';

  if (!hasMariana) {
    const hashedPassword = hashPassword('senha123');
    await db.execute({
      sql: 'INSERT INTO users (id, name, email, password_hash, avatar_url) VALUES (?, ?, ?, ?, ?)',
      args: [marianaId, 'Mariana Silva', marianaEmail, hashedPassword, 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80']
    });

    await db.execute({
      sql: `INSERT INTO user_settings (user_id, initial_weight, protein_goal, tracking_start_date, personal_goal, weight_unit, measurement_unit, onboarding_completed)
            VALUES (?, 88.0, 150.0, '2026-07-01', 'Manter consistência, ganhar disposição e evoluir com autocuidado.', 'kg', 'cm', 1)`,
      args: [marianaId]
    });

    const weights = [
      { date: '2026-07-01', weight: 88.0, time: '07:30', notes: 'Início do acompanhamento no VitaTrack' },
      { date: '2026-07-08', weight: 87.4, time: '07:15', notes: 'Primeira semana consistente com hidratação' },
      { date: '2026-07-15', weight: 86.8, time: '07:40', notes: 'Boa adaptação à meta proteica' },
      { date: '2026-07-22', weight: 86.1, time: '07:20', notes: 'Mais energia no dia a dia' },
      { date: '2026-07-30', weight: 85.7, time: '07:30', notes: 'Fechando o primeiro mês com -2,3 kg' },
      { date: '2026-08-08', weight: 85.0, time: '07:15', notes: 'Roupas já vestindo com mais conforto' },
      { date: '2026-08-16', weight: 84.4, time: '07:35', notes: 'Caminhadas diárias mantidas' },
      { date: '2026-08-25', weight: 83.8, time: '07:20', notes: 'Constância nas refeições' },
      { date: '2026-09-01', weight: 83.2, time: '07:30', notes: 'Dois meses de processo' },
      { date: '2026-09-08', weight: 82.8, time: '07:15', notes: 'Ótima recuperação muscular' },
      { date: '2026-09-12', weight: 82.6, time: '07:20', notes: 'Sensação de leveza' },
      { date: '2026-09-15', weight: 82.4, time: '07:25', notes: 'Meta de 5,6 kg eliminados alcançada!' }
    ];

    for (const w of weights) {
      await db.execute({
        sql: 'INSERT INTO weight_entries (id, user_id, date, weight, time, notes) VALUES (?, ?, ?, ?, ?, ?)',
        args: [`weight-${crypto.randomUUID()}`, marianaId, w.date, w.weight, w.time, w.notes]
      });
    }

    const measurements = [
      { date: '2026-07-01', abdomen: 101, waist: 96, arm: 34, thigh: 60, hip: 108, notes: 'Medições iniciais' },
      { date: '2026-07-25', abdomen: 99, waist: 94, arm: 33.5, thigh: 59, hip: 107, notes: 'Primeiro check de medidas' },
      { date: '2026-08-15', abdomen: 97, waist: 92.5, arm: 33, thigh: 58, hip: 106, notes: 'Meio do caminho' },
      { date: '2026-09-01', abdomen: 95.5, waist: 91, arm: 32.5, thigh: 57, hip: 105, notes: 'Cintura afinando bastante' },
      { date: '2026-09-15', abdomen: 94, waist: 90, arm: 32, thigh: 56, hip: 104, notes: 'Resultado incrível de 73 dias' }
    ];

    for (const m of measurements) {
      await db.execute({
        sql: 'INSERT INTO body_measurements (id, user_id, date, abdomen, waist, arm, thigh, hip, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        args: [`meas-${crypto.randomUUID()}`, marianaId, m.date, m.abdomen, m.waist, m.arm, m.thigh, m.hip, m.notes]
      });
    }

    const proteinEntries = [
      { date: '2026-09-15', meal: 'Café da manhã', name: 'Ovos Cozidos / Mexidos', qty: 100, ref: 100, prot: 13.0, calc: 13.0 },
      { date: '2026-09-15', meal: 'Café da manhã', name: 'Iogurte Grego Natural', qty: 100, ref: 100, prot: 10.0, calc: 10.0 },
      { date: '2026-09-15', meal: 'Almoço', name: 'Peito de Frango Grelhado', qty: 150, ref: 100, prot: 31.0, calc: 46.5 },
      { date: '2026-09-15', meal: 'Lanche da tarde', name: 'Whey Protein Concentrado', qty: 30, ref: 30, prot: 24.0, calc: 24.0 },
      { date: '2026-09-15', meal: 'Jantar', name: 'Salmão Grelhado', qty: 100, ref: 100, prot: 25.0, calc: 25.0 },
      { date: '2026-09-18', meal: 'Café da manhã', name: 'Ovos Cozidos / Mexidos', qty: 100, ref: 100, prot: 13.0, calc: 13.0 },
      { date: '2026-09-18', meal: 'Café da manhã', name: 'Iogurte Grego Natural', qty: 100, ref: 100, prot: 10.0, calc: 10.0 },
      { date: '2026-09-18', meal: 'Almoço', name: 'Peito de Frango Grelhado', qty: 150, ref: 100, prot: 31.0, calc: 46.5 },
      { date: '2026-09-18', meal: 'Lanche da tarde', name: 'Whey Protein Concentrado', qty: 30, ref: 30, prot: 24.0, calc: 24.0 },
      { date: '2026-09-18', meal: 'Jantar', name: 'Filé de Tilápia', qty: 150, ref: 100, prot: 26.0, calc: 39.0 }
    ];

    for (let idx = 0; idx < proteinEntries.length; idx++) {
      const item = proteinEntries[idx];
      await db.execute({
        sql: 'INSERT INTO protein_entries (id, user_id, date, meal_type, food_id, food_name, quantity, reference_amount, protein_amount, calculated_protein) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)',
        args: [`prot-seed-${idx}`, marianaId, item.date, item.meal, item.name, item.qty, item.ref, item.prot, item.calc]
      });
    }

    await db.execute({
      sql: 'INSERT INTO progress_photos (id, user_id, date, frontal_url, lateral_url, back_url, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      args: ['photo-1', marianaId, '2026-07-01',
        'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&auto=format&fit=crop&q=80',
        'Registro fotográfico do primeiro dia'
      ]
    });
  }

  // Garante receitas fit apenas para usuários que ainda não possuem nenhuma receita (batch único por usuário)
  const usersWithoutRecipesRes = await db.execute({
    sql: 'SELECT u.id FROM users u WHERE NOT EXISTS (SELECT 1 FROM recipes r WHERE r.user_id = u.id)',
    args: []
  });

  for (const userRow of usersWithoutRecipesRes.rows) {
    const batchStmts = [];
    for (let rIdx = 0; rIdx < fitRecipes.length; rIdx++) {
      const r = fitRecipes[rIdx];
      const recipeId = `${r.id}-${userRow.id}`;
      batchStmts.push({
        sql: 'INSERT OR IGNORE INTO recipes (id, user_id, name, category, preparation_time, servings, instructions, image_url, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        args: [recipeId, userRow.id, r.name, r.category, r.prep, r.servings, r.instructions, r.image_url, r.notes]
      });
      for (let iIdx = 0; iIdx < r.ingredients.length; iIdx++) {
        const ing = r.ingredients[iIdx];
        batchStmts.push({
          sql: 'INSERT OR IGNORE INTO recipe_ingredients (id, recipe_id, food_name, quantity, unit, protein_amount) VALUES (?, ?, ?, ?, ?, ?)',
          args: [`ing-${recipeId}-${iIdx}`, recipeId, ing.food_name, ing.quantity, ing.unit, ing.protein]
        });
      }
    }
    if (batchStmts.length > 0) {
      await db.batch(batchStmts, 'write');
    }
  }

  console.log('Banco de dados inicializado e seed verificado com sucesso!');
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  runSeed();
}
