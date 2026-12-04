require "rails_helper"

RSpec.describe JobTitle, type: :model do
  it "is valid from the factory" do
    expect(build(:job_title)).to be_valid
  end

  it "strips the name" do
    expect(described_class.new(name: " Engineering ").name).to eq("Engineering")
  end

  it "requires a name" do
    expect(described_class.new).not_to be_valid
  end

  it "requires a unique name, ignoring case" do
    create(:job_title, name: "Engineering")

    expect(build(:job_title, name: "engineering")).not_to be_valid
  end

  it "rejects a name that differs only in case in the database" do
    create(:job_title, name: "Engineering")

    expect { described_class.insert_all!([ { name: "ENGINEERING" } ]) }.to raise_error(ActiveRecord::RecordNotUnique)
  end

  context "when employees use it" do
    let!(:job_title) { create(:employee).job_title }

    it "is not destroyed", :aggregate_failures do
      expect(job_title.destroy).to be(false)
      expect(job_title.errors[:base]).to be_present
    end
  end
end
