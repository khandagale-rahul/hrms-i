require "rails_helper"

# State-changing API requests must be JSON. A cross-site HTML form cannot send
# JSON, and a cross-origin fetch with JSON needs a CORS preflight we never allow.
RSpec.describe "JSON-only state-changing requests", type: :request do
  let!(:user) { create(:user, email_address: "hr@example.com", password: "s3cret-pass") }
  let(:credentials) { { email_address: "hr@example.com", password: "s3cret-pass" } }

  it "rejects a form-encoded login", :aggregate_failures do
    post "/api/v1/session", params: credentials

    expect(response).to have_http_status(:unsupported_media_type)
    expect(response.parsed_body).to eq("error" => "Requests must be JSON")
    expect(response.headers["Set-Cookie"]).to be_nil
    expect(user.sessions).to be_empty
  end

  it "rejects a logout without a JSON content type", :aggregate_failures do
    post "/api/v1/session", params: credentials, as: :json
    delete "/api/v1/session"

    expect(response).to have_http_status(:unsupported_media_type)
    expect(user.sessions.count).to eq(1)
  end

  it "allows GET requests without a content type" do
    get "/api/v1/health"

    expect(response).to have_http_status(:ok)
  end
end
