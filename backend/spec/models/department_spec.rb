require "rails_helper"

RSpec.describe Department, type: :model do
  it "is valid from the factory" do
    expect(build(:department)).to be_valid
  end

  it "strips the name" do
    expect(described_class.new(name: " Engineering ").name).to eq("Engineering")
  end

  it "requires a name" do
    expect(described_class.new).not_to be_valid
  end

  it "requires a unique name, ignoring case" do
    create(:department, name: "Engineering")

    expect(build(:department, name: "engineering")).not_to be_valid
  end

  it "rejects a name that differs only in case in the database" do
    create(:department, name: "Engineering")

    expect { described_class.insert_all!([ { name: "ENGINEERING" } ]) }.to raise_error(ActiveRecord::RecordNotUnique)
  end

  context "when employees use it" do
    let!(:department) { create(:employee).department }

    it "is not destroyed", :aggregate_failures do
      expect(department.destroy).to be(false)
      expect(department.errors[:base]).to be_present
    end
  end
end
