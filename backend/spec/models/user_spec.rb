require "rails_helper"

RSpec.describe User, type: :model do
  it "normalises the email address" do
    user = described_class.new(email_address: "  HR@Example.COM ")

    expect(user.email_address).to eq("hr@example.com")
  end

  it "requires a password" do
    user = described_class.new(email_address: "hr@example.com")

    expect(user).not_to be_valid
  end

  it "authenticates with the right password only", :aggregate_failures do
    user = create(:user, email_address: "hr@example.com", password: "s3cret-pass")

    expect(described_class.authenticate_by(email_address: "hr@example.com", password: "s3cret-pass")).to eq(user)
    expect(described_class.authenticate_by(email_address: "hr@example.com", password: "wrong")).to be_nil
  end
end
