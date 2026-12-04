# Idempotent: safe to run more than once.

# The HR Manager login. Production must set HR_MANAGER_EMAIL and HR_MANAGER_PASSWORD
# (blank counts as missing); development falls back to a known login so a fresh
# checkout can sign in.
hr_manager_setting = lambda do |name, dev_default|
  ENV[name].presence || (Rails.env.development? ? dev_default : abort("Set #{name}"))
end

hr_email = hr_manager_setting.call("HR_MANAGER_EMAIL", "hr@example.com")
hr_password = hr_manager_setting.call("HR_MANAGER_PASSWORD", "password")

load Rails.root.join("db/seeds/reference_data.rb")
load Rails.root.join("db/seeds/employees.rb")

User.find_or_create_by!(email_address: hr_email) { |user| user.password = hr_password }
