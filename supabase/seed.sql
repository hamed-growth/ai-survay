-- Initial catalog from the approved Master Prompt. Plans are seeded as selectable labels;
-- prices intentionally remain NULL until an administrator confirms a regional quote.
-- Example plan names checked against official provider pages on 2026-12-07; keep prices unverified.
insert into public.departments (name, name_key) values
    ('فناوری اطلاعات', 'فناوری اطلاعات'), ('نرم‌افزار', 'نرم‌افزار'),
    ('منابع انسانی', 'منابع انسانی'), ('امور مالی', 'امور مالی'), ('مدیریت', 'مدیریت'),
    ('مدیریت پروژه', 'مدیریت پروژه'), ('بازاریابی', 'بازاریابی'), ('فروش', 'فروش'),
    ('طراحی', 'طراحی'), ('تولید محتوا', 'تولید محتوا'), ('پشتیبانی', 'پشتیبانی'), ('اداری', 'اداری')
on conflict (name_key) do nothing;

insert into public.job_titles (name, name_key) values
    ('برنامه‌نویس', 'برنامه‌نویس'), ('توسعه‌دهنده Frontend', 'توسعه‌دهنده frontend'),
    ('توسعه‌دهنده Backend', 'توسعه‌دهنده backend'), ('توسعه‌دهنده Full Stack', 'توسعه‌دهنده full stack'),
    ('طراح UI/UX', 'طراح ui/ux'), ('طراح گرافیک', 'طراح گرافیک'), ('مدیر پروژه', 'مدیر پروژه'),
    ('کارشناس تولید محتوا', 'کارشناس تولید محتوا'), ('کارشناس منابع انسانی', 'کارشناس منابع انسانی'),
    ('کارشناس مالی', 'کارشناس مالی'), ('کارشناس فروش', 'کارشناس فروش'), ('مدیر', 'مدیر'),
    ('کارشناس پشتیبانی', 'کارشناس پشتیبانی')
on conflict (name_key) do nothing;

insert into public.ai_categories (slug, name_fa, name_en, sort_order) values
    ('general', 'دستیارهای عمومی', 'General assistants', 10),
    ('development', 'برنامه‌نویسی و توسعه', 'Development', 20),
    ('research', 'تحقیق و مستندسازی', 'Research and documentation', 30),
    ('image-design', 'تصویر و طراحی', 'Image and design', 40),
    ('video-audio', 'ویدیو و صدا', 'Video and audio', 50)
on conflict (slug) do update set name_fa = excluded.name_fa, name_en = excluded.name_en,
    sort_order = excluded.sort_order;

insert into public.ai_services
    (slug, category_id, name_fa, name_en, name_key, website_url, features_applicable)
select seed.slug, c.id, seed.name_fa, seed.name_en, seed.slug, seed.website_url, seed.features_applicable
from (values
    ('chatgpt','general','چت‌جی‌پی‌تی','ChatGPT','https://chatgpt.com',true),
    ('claude','general','کلاد','Claude','https://claude.ai',true),
    ('gemini','general','جمینای','Gemini','https://gemini.google.com',true),
    ('grok','general','گروک','Grok','https://grok.com',true),
    ('deepseek','general','دیپ‌سیک','DeepSeek','https://chat.deepseek.com',true),
    ('microsoft-copilot','general','مایکروسافت کوپایلوت','Microsoft Copilot','https://copilot.microsoft.com',true),
    ('meta-ai','general','متا ای‌آی','Meta AI','https://www.meta.ai',true),
    ('mistral-le-chat','general','میسترال ل‌شا','Mistral Le Chat','https://chat.mistral.ai',true),
    ('qwen','general','کیوون','Qwen','https://chat.qwen.ai',true),
    ('poe','general','پو','Poe','https://poe.com',true),
    ('github-copilot','development','گیت‌هاب کوپایلوت','GitHub Copilot','https://github.com/features/copilot',true),
    ('cursor','development','کرسر','Cursor','https://cursor.com',true),
    ('windsurf','development','ویندسرف','Windsurf','https://windsurf.com',true),
    ('replit','development','ریپلیت','Replit','https://replit.com',true),
    ('v0','development','وی‌زیرو','v0','https://v0.dev',true),
    ('lovable','development','لاوبل','Lovable','https://lovable.dev',true),
    ('bolt','development','بولت','Bolt','https://bolt.new',true),
    ('amazon-q-developer','development','آمازون کیو دولوپر','Amazon Q Developer','https://aws.amazon.com/q/developer/',true),
    ('perplexity','research','پرپلکسیتی','Perplexity','https://www.perplexity.ai',true),
    ('notebooklm','research','نوت‌بوک‌ال‌ام','NotebookLM','https://notebooklm.google.com',true),
    ('notion-ai','research','نوشن ای‌آی','Notion AI','https://www.notion.so/product/ai',true),
    ('gamma','research','گاما','Gamma','https://gamma.app',true),
    ('midjourney','image-design','میدجرنی','Midjourney','https://www.midjourney.com',true),
    ('adobe-firefly','image-design','ادوبی فایرفلای','Adobe Firefly','https://firefly.adobe.com',true),
    ('canva-ai','image-design','کانوا ای‌آی','Canva AI','https://www.canva.com/ai/',true),
    ('leonardo-ai','image-design','لئوناردو ای‌آی','Leonardo AI','https://leonardo.ai',true),
    ('ideogram','image-design','ایدئوگرام','Ideogram','https://ideogram.ai',true),
    ('freepik-ai','image-design','فری‌پیک ای‌آی','Freepik AI','https://www.freepik.com/ai',true),
    ('runway','video-audio','ران‌وی','Runway','https://runwayml.com',true),
    ('kling-ai','video-audio','کلینگ ای‌آی','Kling AI','https://klingai.com',true),
    ('heygen','video-audio','هی‌جن','HeyGen','https://www.heygen.com',true),
    ('synthesia','video-audio','سینتزیا','Synthesia','https://www.synthesia.io',true),
    ('elevenlabs','video-audio','الون‌لبز','ElevenLabs','https://elevenlabs.io',true),
    ('suno','video-audio','سونو','Suno','https://suno.com',true),
    ('udio','video-audio','اودیو','Udio','https://www.udio.com',true)
) as seed(slug, category_slug, name_fa, name_en, website_url, features_applicable)
join public.ai_categories c on c.slug = seed.category_slug
on conflict (slug) do update set category_id = excluded.category_id, name_fa = excluded.name_fa,
    name_en = excluded.name_en, website_url = excluded.website_url,
    features_applicable = excluded.features_applicable;

-- Local, same-origin brand marks keep the catalog independent of third-party image hosts.
-- Existing administrator-supplied URLs are preserved; the six unavailable marks use UI initials.
update public.ai_services
set logo_url = '/logos/' || slug || '.svg'
where slug in (
    'chatgpt', 'claude', 'gemini', 'grok', 'deepseek', 'microsoft-copilot', 'meta-ai',
    'mistral-le-chat', 'qwen', 'poe', 'github-copilot', 'cursor', 'windsurf', 'replit', 'v0',
    'lovable', 'amazon-q-developer', 'perplexity', 'notebooklm', 'notion-ai', 'midjourney',
    'adobe-firefly', 'ideogram', 'freepik-ai', 'runway', 'kling-ai', 'elevenlabs', 'suno', 'udio'
)
and logo_url is null;

insert into public.usage_purposes (name_fa, name_en, name_key) values
    ('برنامه‌نویسی','Programming','programming'), ('طراحی و توسعه سایت','Web design and development','web-development'),
    ('توسعه نرم‌افزار','Software development','software-development'), ('رفع باگ','Debugging','debugging'),
    ('بررسی و بهینه‌سازی کد','Code review and optimization','code-review'), ('طراحی رابط و تجربه کاربری','UI/UX design','ui-ux'),
    ('طراحی گرافیکی','Graphic design','graphic-design'), ('تولید تصویر','Image generation','image-generation'),
    ('تولید ویدیو','Video generation','video-generation'), ('تولید صدا','Audio generation','audio-generation'),
    ('تولید محتوا','Content creation','content-creation'), ('نویسندگی','Writing','writing'),
    ('مدیریت پروژه','Project management','project-management'), ('برنامه‌ریزی','Planning','planning'),
    ('مستندسازی','Documentation','documentation'), ('تهیه گزارش','Reporting','reporting'),
    ('تحلیل داده و آمار','Data and statistical analysis','data-analysis'), ('تحقیق و جستجو','Research and search','research'),
    ('ترجمه','Translation','translation'), ('امور اداری','Administrative tasks','administration'),
    ('آموزش و یادگیری','Training and learning','learning'), ('ایده‌پردازی','Ideation','ideation'),
    ('بازاریابی','Marketing','marketing'), ('فروش','Sales','sales'),
    ('اتوماسیون فعالیت‌ها','Task automation','automation'), ('سایر','Other','other')
on conflict (name_key) do nothing;

with feature_seed(service_slug, name_en, source_url) as (values
    ('chatgpt','Chat','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Work','https://openai.com/business/pricing/'),
    ('chatgpt','Codex','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Projects','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Deep Research','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Image generation','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Data analysis','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','File analysis','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Voice','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','GPTs','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Apps and connectors','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('chatgpt','Canvas','https://help.openai.com/en/collections/3742473-chatgpt'),
    ('claude','Chat','https://support.anthropic.com/'), ('claude','Claude Code','https://docs.anthropic.com/en/docs/claude-code/overview'),
    ('claude','Cowork','https://support.anthropic.com/'), ('claude','Artifacts','https://support.anthropic.com/'),
    ('claude','Projects','https://support.anthropic.com/'), ('claude','File analysis','https://support.anthropic.com/'),
    ('gemini','Chat','https://support.google.com/gemini/'), ('gemini','Deep Research','https://support.google.com/gemini/'),
    ('gemini','Canvas','https://support.google.com/gemini/'), ('gemini','Gems','https://support.google.com/gemini/'),
    ('gemini','Image generation','https://support.google.com/gemini/'), ('gemini','Video generation','https://support.google.com/gemini/'),
    ('cursor','Agent','https://docs.cursor.com/'), ('cursor','Tab completion','https://docs.cursor.com/'),
    ('cursor','Chat','https://docs.cursor.com/'), ('cursor','Code review','https://docs.cursor.com/'),
    ('github-copilot','Code completion','https://docs.github.com/en/copilot'),
    ('github-copilot','Chat','https://docs.github.com/en/copilot'),
    ('github-copilot','Agent','https://docs.github.com/en/copilot'),
    ('github-copilot','Code review','https://docs.github.com/en/copilot'),
    ('notebooklm','Source analysis','https://support.google.com/notebooklm/'),
    ('notebooklm','Audio overview','https://support.google.com/notebooklm/'),
    ('notebooklm','Summarization','https://support.google.com/notebooklm/'),
    ('notebooklm','Mind maps','https://support.google.com/notebooklm/'),
    ('midjourney','Image generation','https://docs.midjourney.com/'),
    ('midjourney','Image editing','https://docs.midjourney.com/'),
    ('elevenlabs','Text to speech','https://elevenlabs.io/docs'),
    ('elevenlabs','Voice generation','https://elevenlabs.io/docs'),
    ('elevenlabs','Dubbing','https://elevenlabs.io/docs')
)
insert into public.ai_features (service_id, name_fa, name_en, name_key, source_url)
select s.id, feature_seed.name_en, feature_seed.name_en,
       lower(regexp_replace(feature_seed.name_en, '[^a-zA-Z0-9]+', '-', 'g')),
       feature_seed.source_url
from feature_seed join public.ai_services s on s.slug = feature_seed.service_slug
on conflict (service_id, name_key) do nothing;

with plan_seed(service_slug, name_fa, name_key, plan_type, comparison_group, tier_rank, source_url) as (values
    ('chatgpt','Free','free','free','consumer',0,'https://chatgpt.com/pricing'),
    ('chatgpt','Go','go','paid','consumer',1,'https://chatgpt.com/pricing'),
    ('chatgpt','Plus','plus','paid','consumer',2,'https://chatgpt.com/pricing'),
    ('chatgpt','Pro','pro','paid','consumer',3,'https://chatgpt.com/pricing'),
    ('chatgpt','Business','business','organization','business',1,'https://openai.com/business/pricing/'),
    ('chatgpt','Enterprise','enterprise','organization','business',2,'https://openai.com/business/pricing/'),
    ('chatgpt','Edu','edu','education','education',1,'https://openai.com/business/edu/'),
    ('claude','Free','free','free','consumer',0,'https://claude.com/pricing'),
    ('claude','Pro','pro','paid','consumer',1,'https://claude.com/pricing'),
    ('claude','Max','max','paid','consumer',2,'https://claude.com/pricing'),
    ('claude','Ultra','ultra','paid','consumer',3,'https://claude.com/pricing'),
    ('claude','Team','team','organization','organization',1,'https://claude.com/pricing'),
    ('claude','Enterprise','enterprise','organization','organization',2,'https://claude.com/pricing'),
    ('gemini','Free','free','free','consumer',0,'https://one.google.com/about/google-ai-plans/'),
    ('gemini','Google AI Plus','google-ai-plus','paid','consumer',1,'https://one.google.com/about/google-ai-plans/'),
    ('gemini','Google AI Pro','google-ai-pro','paid','consumer',2,'https://one.google.com/about/google-ai-plans/'),
    ('gemini','Google AI Ultra','google-ai-ultra','paid','consumer',3,'https://one.google.com/about/google-ai-plans/'),
    ('gemini','Workspace','workspace','organization','workspace',1,'https://workspace.google.com/pricing.html'),
    ('github-copilot','Free','free','free','individual',0,'https://github.com/features/copilot/plans'),
    ('github-copilot','Pro','pro','paid','individual',1,'https://github.com/features/copilot/plans'),
    ('github-copilot','Pro+','pro-plus','paid','individual',2,'https://github.com/features/copilot/plans'),
    ('github-copilot','Max','max','paid','individual',3,'https://github.com/features/copilot/plans'),
    ('github-copilot','Business','business','organization','organization',1,'https://github.com/features/copilot/plans'),
    ('github-copilot','Enterprise','enterprise','organization','organization',2,'https://github.com/features/copilot/plans'),
    ('cursor','Free','free','free','individual',0,'https://cursor.com/pricing'),
    ('cursor','Plus','plus','paid','individual',1,'https://cursor.com/pricing'),
    ('cursor','Premium','premium','paid','individual',2,'https://cursor.com/pricing'),
    ('cursor','Super','super','paid','individual',3,'https://cursor.com/pricing'),
    ('cursor','Ultra','ultra','paid','individual',4,'https://cursor.com/pricing'),
    ('cursor','Teams','teams','organization','organization',1,'https://cursor.com/pricing'),
    ('cursor','Enterprise','enterprise','organization','organization',2,'https://cursor.com/pricing'),
    ('midjourney','Basic','basic','paid','individual',1,'https://www.midjourney.com/plans'),
    ('midjourney','Standard','standard','paid','individual',2,'https://www.midjourney.com/plans'),
    ('midjourney','Pro','pro','paid','individual',3,'https://www.midjourney.com/plans'),
    ('midjourney','Mega','mega','paid','individual',4,'https://www.midjourney.com/plans')
)
insert into public.ai_plans (service_id, name_fa, name_key, plan_type, comparison_group, tier_rank, source_url)
select s.id, p.name_fa, p.name_key, p.plan_type, p.comparison_group, p.tier_rank, p.source_url
from plan_seed p join public.ai_services s on s.slug = p.service_slug
on conflict (service_id, name_key) do nothing;
