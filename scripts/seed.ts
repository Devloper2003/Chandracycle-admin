import { db } from "../src/lib/db"
import { hashPassword } from "../src/lib/admin-auth"

async function main() {
  console.log("Seeding admin panel data...")

  // ---- Wipe demo data (keep admins) ----
  console.log("Clearing existing demo data...")
  await db.auditLog.deleteMany()
  await db.authSession.deleteMany()
  await db.subscription.deleteMany()
  await db.user.deleteMany()
  await db.announcement.deleteMany()
  await db.siteSetting.deleteMany()

  // ---- Default admin ----
  const existingAdmin = await db.adminUser.findUnique({ where: { email: "admin@healthapp.com" } })
  if (!existingAdmin) {
    await db.adminUser.create({
      data: {
        email: "admin@healthapp.com",
        name: "Super Admin",
        passwordHash: hashPassword("admin123"),
        role: "super_admin",
        avatar: "SA",
      },
    })
    console.log("Created default admin: admin@healthapp.com / admin123")
  } else {
    console.log("Admin already exists")
  }

  // Secondary admins
  await db.adminUser.upsert({
    where: { email: "support@healthapp.com" },
    update: {},
    create: {
      email: "support@healthapp.com",
      name: "Support Team",
      passwordHash: hashPassword("support123"),
      role: "admin",
      avatar: "ST",
    },
  })

  // ---- Demo end users ----
  const firstNames = ["Aarohi", "Diya", "Ananya", "Ishita", "Kavya", "Meera", "Nisha", "Pooja", "Riya", "Saanvi", "Tanvi", "Vaishali", "Zara", "Aditi", "Bhavya", "Charvi", "Divya", "Esha", "Falguni", "Gauri"]
  const lastNames = ["Sharma", "Verma", "Iyer", "Nair", "Reddy", "Gupta", "Patel", "Mehta", "Kapoor", "Singh", "Rao", "Joshi", "Malhotra", "Chopra", "Bose"]
  const cities = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Jaipur", "Kochi"]
  const statuses: Array<"active" | "suspended" | "banned" | "pending"> = ["active", "active", "active", "active", "suspended", "banned", "pending"]
  const subStatuses: Array<"trialing" | "active" | "expired" | "cancelled" | "suspended" | "none"> = ["trialing", "active", "active", "expired", "cancelled", "suspended", "none", "active"]
  const authProviders = ["email", "google", "apple"]
  const plans = ["monthly", "yearly"]

  const now = Date.now()
  const day = 24 * 60 * 60 * 1000

  const createdUsers = []
  for (let i = 0; i < 48; i++) {
    const fname = firstNames[i % firstNames.length]
    const lname = lastNames[(i * 3) % lastNames.length]
    const name = `${fname} ${lname}`
    const email = `${fname.toLowerCase()}.${lname.toLowerCase()}${i}@example.com`
    const provider = authProviders[i % authProviders.length]
    const accountStatus = statuses[i % statuses.length]
    const subStatus = subStatuses[i % subStatuses.length]
    const tier = subStatus === "active" ? "premium" : i % 4 === 0 ? "premium" : "basic"
    const plan = plans[i % plans.length]
    const createdAt = new Date(now - Math.floor(Math.random() * 120) * day)
    const hasSub = subStatus !== "none" && subStatus !== "trialing"

    const subStart = hasSub ? new Date(now - Math.floor(Math.random() * 60) * day) : null
    const subEnd =
      plan === "monthly"
        ? subStart ? new Date(subStart.getTime() + 30 * day) : null
        : subStart ? new Date(subStart.getTime() + 365 * day) : null

    const trialStart = subStatus === "trialing" ? new Date(now - Math.floor(Math.random() * 7) * day) : null
    const trialEnd = trialStart ? new Date(trialStart.getTime() + 7 * day) : null

    const lastLogin = accountStatus === "active" ? new Date(now - Math.floor(Math.random() * 14) * day) : null

    const user = await db.user.create({
      data: {
        email,
        name,
        phone: `+91 9${String(100000000 + Math.floor(Math.random() * 899999999))}`,
        dateOfBirth: `${1985 + (i % 20)}-0${(i % 9) + 1}-1${i % 9}`,
        country: "India",
        city: cities[i % cities.length],
        height: 150 + (i % 30),
        weight: 45 + (i % 35),
        authProvider: provider,
        passwordHash: provider === "email" ? hashPassword("password123") : null,
        providerUserId: provider !== "email" ? `oauth_${i}_${email}` : null,
        emailVerified: i % 5 !== 0,
        subscriptionTier: tier,
        subscriptionStatus: subStatus,
        subscriptionPlan: hasSub ? plan : null,
        subscriptionStart: subStart,
        subscriptionEnd: subEnd,
        trialStartDate: trialStart,
        trialEndDate: trialEnd,
        accountStatus,
        banReason: accountStatus === "banned" ? "Violated community guidelines" : null,
        notes: accountStatus === "suspended" ? "Under review for suspicious activity" : null,
        lastLoginAt: lastLogin,
        createdAt,
      },
    })
    createdUsers.push({ user, tier, plan, hasSub, subStart, subEnd, subStatus })

    // Create subscription record for paid users
    if (hasSub) {
      const baseAmount = plan === "monthly" ? 199 : 1999
      const gst = +(baseAmount * 0.18).toFixed(2)
      await db.subscription.create({
        data: {
          userId: user.id,
          plan,
          tier,
          amount: baseAmount,
          gst,
          total: +(baseAmount + gst).toFixed(2),
          currency: "INR",
          status: subStatus === "cancelled" ? "cancelled" : subStatus === "expired" ? "expired" : "active",
          startDate: subStart!,
          endDate: subEnd!,
          paymentMethod: ["upi", "card", "netbanking", "wallet", "google_pay"][i % 5],
          transactionId: `TXN${Date.now().toString().slice(-8)}${i}`,
          invoiceId: `INV-2024-${String(1000 + i)}`,
          createdAt: subStart!,
        },
      })
    }

    // Create an auth session for ~half of active users
    if (accountStatus === "active" && i % 2 === 0) {
      await db.authSession.create({
        data: {
          userId: user.id,
          token: `sess_${user.id}_${Math.random().toString(36).slice(2)}`,
          deviceInfo: ["iPhone 14 · Safari", "Pixel 7 · Chrome", "MacBook · Chrome", "Windows · Edge"][i % 4],
          ipAddress: `103.${10 + i}.${20 + i}.${100 + i}`,
          location: `${cities[i % cities.length]}, India`,
          createdAt: new Date(now - Math.floor(Math.random() * 5) * day),
          expiresAt: new Date(now + 7 * day),
          revoked: false,
        },
      })
    }
  }

  // ---- Default site settings ----
  const defaults: Record<string, string> = {
    "maintenance_mode": "false",
    "new_signups": "true",
    "trial_duration_days": "7",
    "monthly_price_inr": "199",
    "yearly_price_inr": "1999",
    "gst_percent": "18",
    "feature_period_tracker": "true",
    "feature_pcos_management": "true",
    "feature_fertility_planner": "true",
    "feature_pregnancy_companion": "true",
    "feature_menopause_assistant": "true",
    "feature_community": "true",
    "feature_ai_coach": "true",
    "feature_marketplace": "false",
    "feature_doctor_finder": "true",
    "max_free_insights_per_day": "3",
    "support_email": "support@healthapp.com",
    "brand_name": "ChandraCycle",
    "currency": "INR",
  }
  for (const [key, value] of Object.entries(defaults)) {
    await db.siteSetting.upsert({
      where: { key },
      update: {},
      create: { key, value },
    })
  }

  // ---- Default announcements ----
  await db.announcement.create({
    data: {
      title: "Welcome to ChandraCycle Premium",
      message: "Unlock AI coach, hormone intelligence & more with Premium. Start your 7-day free trial today.",
      type: "info",
      audience: "free",
      active: true,
    },
  })
  await db.announcement.create({
    data: {
      title: "Scheduled Maintenance",
      message: "The app will be under maintenance on Sunday 2-4 AM IST. Some features may be temporarily unavailable.",
      type: "maintenance",
      audience: "all",
      active: false,
      startDate: new Date(now + 3 * day),
      endDate: new Date(now + 4 * day),
    },
  })
  await db.announcement.create({
    data: {
      title: "New: Menopause Assistant is here",
      message: "Premium members can now access the all-new Menopause Assistant module.",
      type: "success",
      audience: "premium",
      active: true,
    },
  })

  console.log(`Seeded ${createdUsers.length} demo users`)
  console.log("Done.")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
