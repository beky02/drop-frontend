# F30c: the rename sheet's copy, for the owner

No board draws the sheet or its lines (boards.md §6 item 8; 04-screens.md A4 marks the validation lines "new copy
needed"). This table is generated from the message files on this branch (`packages/i18n/src/messages/{auth,me}`), so
it is exactly what the screens show (`e2e/screenshots/me-handle-*`). **en** is exact; **am** is a draft for the
native review (TODO(am-review)): correct it or send yours, and it is pasted as given.

## The owner's answers (28 Nov 2026, through the PM)
1. All 16 new lines **approved as written**. The Amharic keeps TODO(am-review) for the native copywriter.
2. **"Nickname" everywhere:** the ✎'s accessible name is now "Edit nickname" / "ቅጽል ስም ቀይር" (`me.editName`).
3. `auth.nickHelp` stays out of the rename sheet; F33 rewords it for sign-up.
4. No Suggest in the rename sheet.

## New lines (16): approved (the owner, 28 Nov 2026)
The `auth` lines are the nickname field's, shared with F33's sign-up so the two never differ; the `me` lines are the
rename's.

| key | en | am (draft) | note |
| --- | --- | --- | --- |
| `auth.nickChecking` | Checking… | እየተረጋገጠ ነው… | under the field while the check runs |
| `auth.nickFree` | This nickname is free | ይህ ቅጽል ስም ነፃ ነው | under the field: the check says free |
| `auth.nickTaken` | This nickname is taken. Try another. | ይህ ቅጽል ስም ተይዟል። ሌላ ይሞክሩ። | under the field: TAKEN (another account's), or the rename's 409 HANDLE_TAKEN |
| `auth.nickTooShort` | Use at least {min} characters. | ቢያንስ {min} ቁምፊዎችን ይጠቀሙ። | TOO_SHORT; `{min}` = `config.handle.minLength` (3) |
| `auth.nickTooLong` | Use at most {max} characters. | ከ{max} ቁምፊዎች አይብለጥ። | TOO_LONG; `{max}` = `config.handle.maxLength` (16) |
| `auth.nickBadChars` | Use letters, numbers and _ only, starting with a letter. | ፊደላትን፣ ቁጥሮችንና _ ብቻ ይጠቀሙ፤ በፊደል ይጀምሩ። | BAD_CHARACTERS |
| `auth.nickMixed` | Use Amharic or English letters, not both. | የአማርኛ ወይም የእንግሊዝኛ ፊደላትን ይጠቀሙ፤ ሁለቱንም አይቀላቅሉ። | MIXED_SCRIPTS |
| `auth.nickNotAllowed` | This nickname isn't allowed. Try another. | ይህ ቅጽል ስም አይፈቀድም። ሌላ ይሞክሩ። | NOT_ALLOWED (6+ digits, or a blocked word); also a HANDLE_INVALID without a reason |
| `me.nickTitle` | Change your nickname | ቅጽል ስምዎን ይቀይሩ | the sheet's title |
| `me.nickRule` | You can change it once every 30 days. Changing only capital letters counts too. | በ30 ቀናት አንድ ጊዜ መቀየር ይችላሉ። ትልቅ ወይም ትንሽ ፊደል ብቻ መቀየርም ይቆጠራል። | under the title (O13); also the line for a TOO_SOON without its date |
| `me.nickSame` | This is your nickname now. | ይህ የአሁኑ ቅጽል ስምዎ ነው። | under the field when it holds your own nickname exactly (Save off) |
| `me.nickTooSoon` | You can change your nickname again from {when}. | ቅጽል ስምዎን እንደገና መቀየር የሚችሉት ከ{when} ጀምሮ ነው። | 409 HANDLE_CHANGE_TOO_SOON, or `Me.handleChangeableAt` ahead; `{when}` = `nextChangeAt` as "Dec 28, 8:41 PM" / "ዲሴም 28 8:41 ከሰዓት" (Addis time) |
| `me.nickLocked` | You can't change your nickname while a drop you joined is live, paused or about to start. Try again after it ends. | የተቀላቀሉበት ጨረታ በቀጥታ እየተካሄደ፣ ቆሞ ወይም ሊጀምር ሲል ቅጽል ስምዎን መቀየር አይችሉም። ካለቀ በኋላ እንደገና ይሞክሩ። | 409 HANDLE_LOCKED_LIVE (must not say "live" alone) |
| `me.nickSave` | Save | አስቀምጥ | the button |
| `me.nickBusy` | We're busy right now. Try again in a moment. | አሁን ተጨናንቀናል። ትንሽ ቆይተው እንደገና ይሞክሩ። | a 429 or the busy 503 still busy after one wait (the key is kept; the button says Try again) |
| `me.nickSaved` | Nickname changed | ቅጽል ስም ተቀይሯል | the toast after the 200 and `/me`'s re-read |

## Used as they are (5)
| key | en | am | note |
| --- | --- | --- | --- |
| `me.editName` | Edit nickname | ቅጽል ስም ቀይር | the ✎'s accessible name: the board's "Edit name" / "ስም ቀይር", changed by the owner (28 Nov 2026: "nickname" everywhere) |
| `auth.nickL` | Nickname | ቅጽል ስም | the field's label (handoff `auth.nickL`) |
| `common.tryAgain` | Try again | እንደገና ይሞክሩ | the button after no answer or a busy answer (existing) |
| `common.busy` | Please wait… | እባክዎ ይጠብቁ… | read out while saving (existing) |
| `me.saveFailed` | We couldn't save this. Check your connection and try again. | ይህን ማስቀመጥ አልቻልንም። ግንኙነትዎን አረጋግጠው እንደገና ይሞክሩ። | no answer, or an answer without a code; also VALIDATION and 403 (existing, F30a) |

## Questions (3), answered above
1. **One word:** the code says handle, A4 says "Nickname", and the board's ✎ says "Edit name" / "ስም ቀይር". My
   default is "nickname" everywhere, with the ✎'s label "Edit nickname" / "ቅጽል ስም ቀይር". Or keep "Edit name"?
2. **`auth.nickHelp`** ("Your number is never shown in full. Others see +251 9•• ••• •42.") conflicts with O15:
   masks are off by default, so others see no number at all. My default is to leave it out of the sheet, and F33
   rewords it.
3. **No Suggest** in the rename sheet (F33 builds it for sign-up): my default.
