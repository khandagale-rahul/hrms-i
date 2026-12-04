require "rails_helper"

RSpec.describe "React app fallback", type: :request do
  let(:public_dir) { Pathname.new(Dir.mktmpdir) }

  before do
    public_dir.join("index.html").write("<div id=\"root\"></div>")
    allow(Rails).to receive(:public_path).and_return(public_dir)
  end

  after { FileUtils.remove_entry(public_dir) }

  it "serves index.html at the root", :aggregate_failures do
    get "/", headers: { "Accept" => "text/html" }

    expect(response).to have_http_status(:ok)
    expect(response.media_type).to eq("text/html")
    expect(response.body).to include("<div id=\"root\"></div>")
  end

  it "serves index.html for a React route", :aggregate_failures do
    get "/employees/42", headers: { "Accept" => "text/html" }

    expect(response).to have_http_status(:ok)
    expect(response.body).to include("<div id=\"root\"></div>")
  end

  it "does not fall back for unknown API paths" do
    get "/api/v1/unknown", headers: { "Accept" => "text/html" }

    expect(response).to have_http_status(:not_found)
  end
end
