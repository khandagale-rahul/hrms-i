# Idempotent: safe to run more than once.

# The HR Manager login. Production must set HR_MANAGER_EMAIL and HR_MANAGER_PASSWORD;
# development falls back to a known login so a fresh checkout can sign in.
dev_defaults = Rails.env.development? ? { "HR_MANAGER_EMAIL" => "hr@example.com", "HR_MANAGER_PASSWORD" => "password" } : {}
hr_email = ENV.fetch("HR_MANAGER_EMAIL") { dev_defaults.fetch("HR_MANAGER_EMAIL") { abort "Set HR_MANAGER_EMAIL" } }
hr_password = ENV.fetch("HR_MANAGER_PASSWORD") { dev_defaults.fetch("HR_MANAGER_PASSWORD") { abort "Set HR_MANAGER_PASSWORD" } }

User.find_or_create_by!(email_address: hr_email) { |user| user.password = hr_password }
