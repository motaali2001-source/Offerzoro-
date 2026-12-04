CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" text NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp,
	"refreshTokenExpiresAt" timestamp,
	"scope" text,
	"password" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "affiliate" (
	"id" serial PRIMARY KEY NOT NULL,
	"visibleAffId" text,
	"userId" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"company" text,
	"website" text,
	"phone" text,
	"addressLine1" text,
	"addressLine2" text,
	"city" text,
	"state" text,
	"postalCode" text,
	"country" text,
	"taxId" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"payoutMethod" text DEFAULT 'paypal',
	"payoutDetails" text,
	"postbackUrl" text,
	"commission" numeric(5, 2) DEFAULT '10.00' NOT NULL,
	"pendingBalance" numeric(12, 2) DEFAULT '0',
	"approvedBalance" numeric(12, 2) DEFAULT '0',
	"balance" numeric(12, 2) DEFAULT '0' NOT NULL,
	"totalEarnings" numeric(12, 2) DEFAULT '0' NOT NULL,
	"totalClicks" integer DEFAULT 0 NOT NULL,
	"totalConversions" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "affiliate_offer" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"affiliateId" integer NOT NULL,
	"offerId" integer NOT NULL,
	"customCommission" numeric(5, 2),
	"trackingLink" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chargeback" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"conversionId" integer NOT NULL,
	"affiliateId" integer NOT NULL,
	"offerId" integer NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"reason" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"processedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "click" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"affiliateId" integer NOT NULL,
	"offerId" integer NOT NULL,
	"clickId" text NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"country" text,
	"city" text,
	"device" text,
	"browser" text,
	"os" text,
	"referrer" text,
	"subId1" text,
	"subId2" text,
	"subId3" text,
	"subId4" text,
	"subId5" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "click_clickId_unique" UNIQUE("clickId")
);
--> statement-breakpoint
CREATE TABLE "conversion" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"affiliateId" integer NOT NULL,
	"offerId" integer NOT NULL,
	"clickId" text NOT NULL,
	"transactionId" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"revenue" numeric(12, 2) DEFAULT '0' NOT NULL,
	"payout" numeric(12, 2) DEFAULT '0' NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"country" text,
	"ipAddress" text,
	"offerName" text,
	"externalOfferId" text,
	"externalUserId" text,
	"sub1" text,
	"sub2" text,
	"rawPostback" text,
	"publisherEarned" numeric(12, 2),
	"userReward" numeric(12, 2),
	"postbackStatus" text,
	"postbackUrl" text,
	"postbackResponse" text,
	"postbackSentAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offer" (
	"id" serial PRIMARY KEY NOT NULL,
	"externalId" text,
	"externalSource" text,
	"userId" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"url" text NOT NULL,
	"previewUrl" text,
	"image" text,
	"category" text DEFAULT 'other' NOT NULL,
	"subCategory" text[] DEFAULT '{}',
	"status" text DEFAULT 'draft' NOT NULL,
	"payoutType" text DEFAULT 'cpa' NOT NULL,
	"payoutAmount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"conversionGoal" text DEFAULT 'sale',
	"conversionEvents" jsonb DEFAULT '[]'::jsonb,
	"countries" text[] DEFAULT '{}',
	"devices" text[] DEFAULT '{}',
	"allowedTrafficSources" text[] DEFAULT '{}',
	"dailyCap" integer,
	"totalCap" integer,
	"startDate" timestamp,
	"endDate" timestamp,
	"requiresApproval" boolean DEFAULT false NOT NULL,
	"epc" numeric(10, 4) DEFAULT '0',
	"popularity" integer DEFAULT 0,
	"totalClicks" integer DEFAULT 0 NOT NULL,
	"totalConversions" integer DEFAULT 0 NOT NULL,
	"totalRevenue" numeric(12, 2) DEFAULT '0' NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offer_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"affiliateId" integer NOT NULL,
	"offerId" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"message" text,
	"adminNotes" text,
	"reviewedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offerwall" (
	"id" serial PRIMARY KEY NOT NULL,
	"affiliateId" integer NOT NULL,
	"name" text DEFAULT 'My Offerwall' NOT NULL,
	"apiKey" text NOT NULL,
	"pointsPerDollar" integer DEFAULT 100 NOT NULL,
	"currencyName" text DEFAULT 'Points' NOT NULL,
	"publisherCutPercent" numeric(5, 2) DEFAULT '0' NOT NULL,
	"userPayoutPercent" numeric(5, 2) DEFAULT '80' NOT NULL,
	"primaryColor" text DEFAULT '#10b981',
	"theme" text DEFAULT 'dark',
	"isActive" boolean DEFAULT true NOT NULL,
	"totalImpressions" integer DEFAULT 0 NOT NULL,
	"totalClicks" integer DEFAULT 0 NOT NULL,
	"totalConversions" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "offerwall_apiKey_unique" UNIQUE("apiKey")
);
--> statement-breakpoint
CREATE TABLE "offerwall_click" (
	"id" serial PRIMARY KEY NOT NULL,
	"offerwallId" integer NOT NULL,
	"offerId" integer NOT NULL,
	"externalUserId" text NOT NULL,
	"ipAddress" text,
	"clickId" text NOT NULL,
	"status" text DEFAULT 'clicked' NOT NULL,
	"pointsAwarded" integer DEFAULT 0,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"convertedAt" timestamp
);
--> statement-breakpoint
CREATE TABLE "offerwall_network" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"apiUrl" text NOT NULL,
	"apiMethod" text DEFAULT 'GET' NOT NULL,
	"authType" text DEFAULT 'query' NOT NULL,
	"authParamName" text,
	"authToken" text,
	"extraParams" jsonb DEFAULT '{}'::jsonb,
	"offersPath" text,
	"fieldMap" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"defaultCategory" text DEFAULT 'other',
	"postbackToken" text NOT NULL,
	"lastSyncedAt" timestamp,
	"lastSyncStatus" text,
	"lastSyncMessage" text,
	"totalOffersSynced" integer DEFAULT 0 NOT NULL,
	"totalConversions" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "offerwall_network_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "payout" (
	"id" serial PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"affiliateId" integer NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"method" text DEFAULT 'paypal' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"transactionId" text,
	"payoutDetails" jsonb,
	"notes" text,
	"processedAt" timestamp,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"payout_cut_percent" numeric(5, 2) DEFAULT '0' NOT NULL,
	"inbound_postback_token" text,
	"default_points_per_dollar" integer DEFAULT 100 NOT NULL,
	"offerwall_approval_mode" text DEFAULT 'manual' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expiresAt" timestamp NOT NULL,
	"token" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"impersonatedBy" text,
	"userId" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"image" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"role" text DEFAULT 'publisher' NOT NULL,
	"banned" boolean DEFAULT false,
	"banReason" text,
	"banExpires" timestamp,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp NOT NULL,
	"createdAt" timestamp DEFAULT now(),
	"updatedAt" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;