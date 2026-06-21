const { Client, GatewayIntentBits, Partials, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const config = require('./config.json');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ],
    partials: [
        Partials.Channel, 
        Partials.Message 
    ]
});

client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);
});

// Function to create the Admin Review Embed
function createReviewEmbed(user, data, robloxAvatarUrl) {
    return new EmbedBuilder()
        .setColor("#000000")
        .setTitle("نظام التفعيل | NTRP")
        .setThumbnail(robloxAvatarUrl || null)
        .setDescription(`**تقديم جديد**\n\n**المقدم :** <@${user.id}>`)
        .addFields(
            { name: '1 - Name - الاسم', value: data.name, inline: true },
            { name: '2 - Age - العمر', value: data.age, inline: true },
            { name: '3 - User Roblox - يوزر روبلوكس', value: data.robloxUsername, inline: true },
            { name: '4 - Question - إجابة السؤال', value: data.questionAnswer, inline: false },
            { name: '6 - Accept / reject - قبول / رفض', value: 'بانتظار المراجعة...', inline: false }
        )
        .setFooter({ text: "All rights reserved to © 2026 Night Town RP ER:LC", iconURL: client.user.displayAvatarURL() })
        .setTimestamp();
}

client.on('interactionCreate', async interaction => {
    if (interaction.isButton()) {
        if (interaction.customId === 'verify_button') {
            const modal = new ModalBuilder()
                .setCustomId('verification_modal')
                .setTitle('Roblox Verification');

            const nameInput = new TextInputBuilder()
                .setCustomId('name_input')
                .setLabel('الاسم - Name')
                .setStyle(TextInputStyle.Short)
                .setRequired(true);

            const ageInput = new TextInputBuilder()
                .setCustomId('age_input')
                .setLabel('العمر - Age')
                .setStyle(TextInputStyle.Short)
                .setRequired(true);

            const randomQuestion = config.VERIFICATION_QUESTIONS[Math.floor(Math.random() * config.VERIFICATION_QUESTIONS.length)];
            const questionInput = new TextInputBuilder()
                .setCustomId('question_input')
                .setLabel(randomQuestion)
                .setStyle(TextInputStyle.Paragraph)
                .setRequired(true);

            const robloxUsernameInput = new TextInputBuilder()
                .setCustomId('roblox_username_input')
                .setLabel('يوزر روبلوكس - Roblox Username')
                .setStyle(TextInputStyle.Short)
                .setRequired(true);

            modal.addComponents(
                new ActionRowBuilder().addComponents(nameInput),
                new ActionRowBuilder().addComponents(ageInput),
                new ActionRowBuilder().addComponents(questionInput),
                new ActionRowBuilder().addComponents(robloxUsernameInput)
            );

            await interaction.showModal(modal);
        }

        // Handle Accept/Reject Buttons
        const [action, userId] = interaction.customId.split('_');
        if (action === 'accept' || action === 'reject') {
            const member = await interaction.guild.members.fetch(interaction.user.id);
            if (!member.roles.cache.has(config.ADMIN_ROLE_ID)) {
                return interaction.reply({ content: 'ليس لديك الصلاحية.', ephemeral: true });
            }

            await interaction.deferUpdate();
            const originalEmbed = interaction.message.embeds[0];
            const userToNotify = await client.users.fetch(userId);

            const updatedEmbed = EmbedBuilder.from(originalEmbed);
            const statusIndex = updatedEmbed.data.fields.findIndex(f => f.name.includes('6 - Accept / reject'));

            if (action === 'accept') {
                updatedEmbed.data.fields[statusIndex].value = `Accept ✅\nBy: <@${interaction.user.id}>`;
                updatedEmbed.setColor('#00FF00');
                await userToNotify.send({ content: 'تهانينا! تم قبول طلب التفعيل الخاص بك بنجاح.' }).catch(() => {});
            } else {
                updatedEmbed.data.fields[statusIndex].value = `Reject ❌\nBy: <@${interaction.user.id}>`;
                updatedEmbed.setColor('#FF0000');
                await userToNotify.send({ content: 'للأسف، تم رفض طلب التفعيل الخاص بك.' }).catch(() => {});
            }

            await interaction.message.edit({ embeds: [updatedEmbed], components: [] });
        }
    }

    if (interaction.isModalSubmit() && interaction.customId === 'verification_modal') {
        const data = {
            name: interaction.fields.getTextInputValue('name_input'),
            age: interaction.fields.getTextInputValue('age_input'),
            questionAnswer: interaction.fields.getTextInputValue('question_input'),
            robloxUsername: interaction.fields.getTextInputValue('roblox_username_input')
        };

        await interaction.deferReply({ ephemeral: true });

        try {
            // Fetch Roblox Data
            const userSearch = await fetch(`https://users.roblox.com/v1/usernames/users`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ usernames: [data.robloxUsername], excludeBannedUsers: true })
            }).then(res => res.json());

            let robloxAvatarUrl = null;
            if (userSearch.data && userSearch.data.length > 0) {
                const userId = userSearch.data[0].id;
                const avatar = await fetch(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${userId}&size=150x150&format=Png`).then(res => res.json());
                if (avatar.data && avatar.data.length > 0) robloxAvatarUrl = avatar.data[0].imageUrl;
            }

            const adminChannel = await client.channels.fetch(config.ADMIN_REVIEW_CHANNEL_ID);
            const reviewEmbed = createReviewEmbed(interaction.user, data, robloxAvatarUrl);
            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`accept_${interaction.user.id}`).setLabel('Accept').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`reject_${interaction.user.id}`).setLabel('Reject').setStyle(ButtonStyle.Danger)
            );

            await adminChannel.send({ embeds: [reviewEmbed], components: [buttons] });
            await interaction.editReply({ content: 'تم إرسال طلبك للمراجعة بنجاح!' });
        } catch (error) {
            console.error(error);
            await interaction.editReply({ content: 'حدث خطأ أثناء معالجة الطلب.' });
        }
    }
});

client.login(config.TOKEN);
