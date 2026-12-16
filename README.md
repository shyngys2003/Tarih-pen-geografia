# Тарих пен география тоғысқанда — Cloud MVP 0.2

## Жергілікті іске қосу
Node.js 20+ қажет:
```bash
npm install
npm run dev
```

## Supabase орнату
1. Жоба ашыңыз: https://supabase.com/dashboard
2. Authentication -> Providers ішінен Anonymous Sign-ins қосыңыз.
3. SQL Editor ішінде `supabase/schema.sql` файлын орындаңыз.
4. Project Settings -> API ішінен Project URL және anon/publishable key алыңыз.
5. `.env.example` файлын `.env.local` деп көшіріп, екі мәнді енгізіңіз.
6. Қайта іске қосыңыз: `npm run dev`.

**Қауіпсіздік:** `service_role` key браузерге салынбайды. Тек anon/publishable key қолданыңыз.

## Vercel жариялау
GitHub репозиторийге жүктеп, Vercel-ге импорттаңыз:
- Framework: Vite
- Build: `npm run build`
- Output: `dist`
- Environment Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

## Cloud MVP 0.2 мүмкіндіктері
- Бөлме ашу және 6 таңбалы код алу.
- Команданың кодпен қосылуы.
- Realtime арқылы командалар ұпайларын жаңарту.
- Мұғалімге +5/-5 ұпай өзгерту.

## Әзірге шектеулер
- QR-код келесі итерацияда қосылады; қазір 6 таңбалы код қолданылады.
- Сұрақтар, жауаптар және кезең ауысуы әлі барлық құрылғыға синхрондалмайды.
- Supabase жобасы мен Vercel environment variables орнатылмайынша бұлтты режим жұмыс істемейді.
- Тегін тарифтерде абсолютті 24/7 uptime кепілденбейді.
- Өндірістік іске қосар алдында CAPTCHA/rate limits, бөлме иесін басқару және аудит журналын қосу керек.
