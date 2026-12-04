module AuthHelpers
  # Logs in through the session API, so the request gets a real session cookie.
  def log_in(user = create(:user, password: "password"))
    post "/api/v1/session", params: { email_address: user.email_address, password: "password" }, as: :json
    user
  end
end

RSpec.configure do |config|
  config.include AuthHelpers, type: :request
end
