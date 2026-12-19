// A thin string of lights along the very top edge. Pure CSS, two elements, no layout impact:
// it sits inside the 12px gap above the header and never covers content.
export default function FestiveLights() {
  return (
    <div className="fx-lights" aria-hidden="true">
      <div className="fx-bulbs fx-bulbs-a fx-anim" />
      <div className="fx-bulbs fx-bulbs-b fx-anim" />
    </div>
  )
}
